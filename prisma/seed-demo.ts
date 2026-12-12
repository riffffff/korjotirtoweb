import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import * as zlib from 'zlib';
import { Pool } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

// Load .env.local first (recommended for local/demo DB), fallback to .env
const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath, override: true });
} else {
    dotenv.config();
}

const rawConnectionString = (process.env.DEMO_DATABASE_URL || process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim();

const PROTECTED_PROD_REFS = ['ckdyaepuvgrxjbkchrpw', 'xfbkkfnkcivwbuwhqkic'];
const matchedProdRef = PROTECTED_PROD_REFS.find((ref) => rawConnectionString.includes(ref));
if (matchedProdRef && !process.argv.includes('--allow-prod-demo')) {
    console.error(
        `🚨 SAFETY BLOCK: Dilarang menjalankan seed demo pada database PRODUCTION (${matchedProdRef})!\n` +
        '   Gunakan database lokal/demo lewat .env.local atau DEMO_DATABASE_URL="postgresql://..." npm run seed:demo',
    );
    process.exit(1);
}

if (!rawConnectionString) {
    console.error('❌ Connection string database kosong. Set DEMO_DATABASE_URL atau DATABASE_URL di .env.local.');
    process.exit(1);
}

const connectionString = rawConnectionString
    .replace(/([?&])(pgbouncer|sslmode)=[^&]*&?/g, '$1')
    .replace(/[?&]$/, '');

const pool = new Pool({
    connectionString,
    ssl: !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1')
        ? { rejectUnauthorized: false }
        : undefined,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const RATE_K1 = 1800;
const RATE_K2 = 3000;
const K1_LIMIT = 40;
const ADMIN_FEE = 3000;
const PENALTY_RATE = 5000;

const MONTH_NAMES = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function formatPeriodLabel(period: string): string {
    const [year, month] = period.split('-');
    return `${MONTH_NAMES[Number(month) - 1] ?? month} ${year}`;
}

/**
 * Generates a clean, valid PNG receipt-like card locally so next/image previews
 * render crisply during demo videos without external network dependencies.
 */
function ensureDemoReceiptPng(): string {
    const dir = path.join(process.cwd(), 'public', 'uploads', 'payment-proofs');
    const fileName = 'demo-bukti-transfer.png';
    const filePath = path.join(dir, fileName);

    fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(filePath)) {
        return `/uploads/payment-proofs/${fileName}`;
    }

    const width = 360;
    const height = 480;
    const raw = Buffer.alloc(height * (1 + width * 4));

    const setPixel = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return;
        const offset = y * (1 + width * 4) + 1 + x * 4;
        raw[offset] = r;
        raw[offset + 1] = g;
        raw[offset + 2] = b;
        raw[offset + 3] = a;
    };

    const fillRect = (x0: number, y0: number, w: number, h: number, r: number, g: number, b: number) => {
        for (let y = y0; y < y0 + h; y++) {
            for (let x = x0; x < x0 + w; x++) {
                setPixel(x, y, r, g, b);
            }
        }
    };

    // Soft light slate background
    fillRect(0, 0, width, height, 241, 245, 249);
    // White receipt card
    fillRect(24, 24, width - 48, height - 48, 255, 255, 255);
    // Top blue bank header banner
    fillRect(24, 24, width - 48, 84, 2, 136, 209);
    // Green verified status bar
    fillRect(48, 132, width - 96, 40, 220, 252, 231);
    fillRect(64, 146, 120, 12, 22, 163, 74);
    // Simulated amount block
    fillRect(48, 196, 140, 14, 148, 163, 184);
    fillRect(48, 220, 200, 28, 15, 23, 42);
    // Divider
    fillRect(48, 268, width - 96, 2, 226, 232, 240);
    // Simulated receipt rows
    const rowY = [292, 326, 360, 394];
    for (const y of rowY) {
        fillRect(48, y, 100, 12, 148, 163, 184);
        fillRect(190, y, 122, 12, 51, 65, 85);
    }

    const crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        crcTable[n] = c >>> 0;
    }

    const crc32 = (buf: Buffer) => {
        let c = 0xffffffff;
        for (let i = 0; i < buf.length; i++) {
            c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
        }
        return (c ^ 0xffffffff) >>> 0;
    };

    const makeChunk = (type: string, data: Buffer) => {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length, 0);
        const typeBuf = Buffer.from(type, 'ascii');
        const crcBuf = Buffer.alloc(4);
        crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
        return Buffer.concat([len, typeBuf, data, crcBuf]);
    };

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        makeChunk('IHDR', ihdr),
        makeChunk('IDAT', zlib.deflateSync(raw)),
        makeChunk('IEND', Buffer.alloc(0)),
    ]);

    fs.writeFileSync(filePath, png);
    return `/uploads/payment-proofs/${fileName}`;
}

interface DemoCustomerConfig {
    name: string;
    phone: string;
    unpaidMonths: number;
    partialLastMonth?: number;
    depositBalance?: number;
    usages: number[]; // 8 months (2026-05 .. 2026-12)
    preferOnlinePayment?: boolean;
    proofScenario?: 'PENDING' | 'APPROVED' | 'REJECTED';
    rejectionReason?: string;
    payDayBase: number;
}

const PERIODS = [
    '2026-05',
    '2026-06',
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
];

const DEMO_CUSTOMERS: DemoCustomerConfig[] = [
    {
        // No. 1: Ideal untuk demo Bayar di Loket + Gunakan Saldo + Uang Pas
        name: 'Ibu Siti Aminah',
        phone: '081234560001',
        unpaidMonths: 1,
        depositBalance: 5000,
        usages: [14, 15, 13, 16, 15, 14, 15, 16],
        payDayBase: 28,
    },
    {
        // No. 2: Ideal untuk demo Bayar Online (belum ada pengajuan pending)
        name: 'Bpk. Ahmad Fauzi',
        phone: '081234560002',
        unpaidMonths: 1,
        usages: [11, 12, 10, 13, 12, 11, 12, 14],
        payDayBase: 27,
    },
    {
        // No. 3: Punya bukti bayar PENDING -> bottom bar tampil "Menunggu Konfirmasi"
        name: 'Ibu Sri Wahyuni',
        phone: '081234560003',
        unpaidMonths: 1,
        usages: [12, 11, 13, 12, 14, 13, 12, 12],
        proofScenario: 'PENDING',
        payDayBase: 29,
    },
    {
        // No. 4: Top Penunggak #1 (4 bln) + Anomali Lonjakan (12 -> 34 m³) + Bukti PENDING
        name: 'Bpk. Hendra Wijaya',
        phone: '081234560004',
        unpaidMonths: 4,
        usages: [14, 15, 13, 14, 13, 12, 12, 34],
        proofScenario: 'PENDING',
        payDayBase: 30,
    },
    {
        // No. 5: Punya bukti bayar REJECTED -> demo notifikasi alasan penolakan & upload ulang
        name: 'Ibu Rina Kartika',
        phone: '081234560005',
        unpaidMonths: 1,
        usages: [10, 11, 12, 10, 11, 12, 11, 13],
        proofScenario: 'REJECTED',
        rejectionReason: 'Foto bukti transfer buram dan nominal tidak terbaca, mohon unggah ulang.',
        payDayBase: 26,
    },
    {
        // No. 6: Top Penunggak #2 (3 bln) + Pemakaian Tertinggi (52 m³, kena K1 + K2)
        name: 'Bpk. Budi Santoso',
        phone: '081234560006',
        unpaidMonths: 3,
        usages: [30, 32, 35, 34, 36, 38, 41, 52],
        payDayBase: 28,
    },
    {
        // No. 7: Lunas semua + Anomali 0 m³ (meter macet) + riwayat bayar Transfer (APPROVED)
        name: 'Ibu Dewi Lestari',
        phone: '081234560007',
        unpaidMonths: 0,
        usages: [15, 14, 16, 15, 13, 14, 12, 0],
        preferOnlinePayment: true,
        proofScenario: 'APPROVED',
        payDayBase: 29,
    },
    {
        // No. 8: Pembayaran Sebagian (PARTIAL) di bulan terakhir
        name: 'Bpk. Agus Pratama',
        phone: '081234560008',
        unpaidMonths: 1,
        partialLastMonth: 15000,
        usages: [18, 17, 19, 18, 16, 17, 18, 20],
        payDayBase: 25,
    },
    {
        // No. 9: Top Penunggak #3 (3 bln) + Anomali Lonjakan (10 -> 28 m³)
        name: 'Ibu Endang Susilowati',
        phone: '081234560009',
        unpaidMonths: 3,
        usages: [11, 10, 12, 11, 10, 11, 10, 28],
        payDayBase: 30,
    },
    {
        // No. 10: Top Penunggak #4 (2 bln)
        name: 'Bpk. Slamet Riyadi',
        phone: '081234560010',
        unpaidMonths: 2,
        usages: [16, 15, 17, 16, 18, 17, 16, 17],
        payDayBase: 27,
    },
    {
        // No. 11: Top Penunggak #5 (2 bln) + Anomali 0 m³
        name: 'Ibu Nurul Hidayah',
        phone: '081234560011',
        unpaidMonths: 2,
        usages: [9, 10, 8, 9, 10, 9, 8, 0],
        payDayBase: 24,
    },
    {
        // No. 12: Belum bayar 1 bulan + Bukti PENDING #3
        name: 'Bpk. Joko Susilo',
        phone: '081234560012',
        unpaidMonths: 1,
        usages: [19, 20, 18, 21, 19, 20, 21, 22],
        proofScenario: 'PENDING',
        payDayBase: 29,
    },
    {
        name: 'Bpk. Wahyu Setiawan',
        phone: '081234560013',
        unpaidMonths: 0,
        depositBalance: 3500,
        usages: [14, 13, 15, 14, 15, 14, 13, 14],
        preferOnlinePayment: true,
        proofScenario: 'APPROVED',
        payDayBase: 30,
    },
    {
        name: 'Ibu Yuni Astuti',
        phone: '081234560014',
        unpaidMonths: 0,
        usages: [8, 9, 10, 9, 8, 9, 10, 9],
        payDayBase: 28,
    },
    {
        name: 'Bpk. Bambang Sutrisno',
        phone: '081234560015',
        unpaidMonths: 0,
        depositBalance: 10000,
        usages: [22, 24, 21, 23, 25, 22, 24, 23],
        payDayBase: 26,
    },
    {
        name: 'Ibu Hartini',
        phone: '081234560016',
        unpaidMonths: 0,
        usages: [12, 13, 11, 12, 13, 12, 11, 12],
        payDayBase: 1,
    },
    {
        name: 'Bpk. Eko Prasetyo',
        phone: '081234560017',
        unpaidMonths: 0,
        usages: [17, 16, 18, 17, 16, 18, 17, 16],
        preferOnlinePayment: true,
        payDayBase: 29,
    },
    {
        name: 'Ibu Sulastri',
        phone: '081234560018',
        unpaidMonths: 0,
        depositBalance: 2000,
        usages: [9, 10, 9, 11, 10, 9, 10, 11],
        payDayBase: 2,
    },
    {
        name: 'Bpk. Rudi Hartono',
        phone: '081234560019',
        unpaidMonths: 1,
        usages: [15, 14, 16, 15, 14, 15, 16, 15],
        payDayBase: 27,
    },
    {
        name: 'Ibu Lestari Ningsih',
        phone: '081234560020',
        unpaidMonths: 0,
        usages: [13, 12, 14, 13, 12, 14, 13, 12],
        payDayBase: 30,
    },
    {
        name: 'Bpk. Supriyadi',
        phone: '081234560021',
        unpaidMonths: 0,
        usages: [20, 19, 21, 20, 19, 21, 20, 19],
        payDayBase: 28,
    },
    {
        name: 'Ibu Mulyani',
        phone: '081234560022',
        unpaidMonths: 1,
        usages: [11, 12, 10, 11, 12, 11, 10, 12],
        payDayBase: 25,
    },
    {
        name: 'Bpk. Darmawan',
        phone: '081234560023',
        unpaidMonths: 0,
        usages: [16, 17, 15, 16, 17, 16, 15, 16],
        payDayBase: 3,
    },
    {
        name: 'Ibu Fatimah Zahra',
        phone: '081234560024',
        unpaidMonths: 0,
        depositBalance: 4000,
        usages: [10, 11, 10, 12, 11, 10, 11, 10],
        preferOnlinePayment: true,
        payDayBase: 30,
    },
];

function computePaymentDate(period: string, dayOfMonth: number, hourOffset: number): Date {
    const [yearStr, monthStr] = period.split('-');
    let year = Number(yearStr);
    let month = Number(monthStr);

    // If pay day is 1..5, payment happened early in the NEXT month
    if (dayOfMonth <= 5) {
        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
    }

    const maxDay = new Date(year, month, 0).getDate();
    const clampedDay = Math.min(Math.max(1, dayOfMonth), maxDay);
    const hour = 8 + (hourOffset % 10);
    const minute = (hourOffset * 7) % 60;
    return new Date(Date.UTC(year, month - 1, clampedDay, hour - 7, minute, 0));
}

async function main() {
    console.log('🎬 Memulai Demo Video Seeder untuk Korjo Tirto...');

    const demoProofUrl = ensureDemoReceiptPng();

    // 1. Bersihkan data lama pada DB demo/lokal
    try {
        await prisma.$executeRawUnsafe(
            'TRUNCATE TABLE "payment_proofs", "audit_logs", "payments", "bill_items", "bills", "meter_readings", "customers", "settings", "users" RESTART IDENTITY CASCADE;',
        );
    } catch {
        await prisma.paymentProof.deleteMany();
        await prisma.audit_logs.deleteMany();
        await prisma.payment.deleteMany();
        await prisma.billItem.deleteMany();
        await prisma.bill.deleteMany();
        await prisma.meterReading.deleteMany();
        await prisma.customer.deleteMany();
        await prisma.setting.deleteMany();
        await prisma.users.deleteMany();
    }
    console.log('✔ Database demo dibersihkan.');

    // 2. Pengaturan Lengkap (aman tampil di video tutorial)
    await prisma.setting.createMany({
        data: [
            { key: 'RATE_K1', value: String(RATE_K1), description: 'Tarif per m³ untuk 0–40 m³' },
            { key: 'RATE_K2', value: String(RATE_K2), description: 'Tarif per m³ untuk >40 m³' },
            { key: 'ADMIN_FEE', value: String(ADMIN_FEE), description: 'Biaya admin bulanan' },
            { key: 'PENALTY_RATE', value: String(PENALTY_RATE), description: 'Denda keterlambatan' },
            { key: 'payment_bank_name', value: 'BRI', description: 'Nama bank tujuan transfer' },
            { key: 'payment_account_number', value: '0123-01-004567-53-9', description: 'Nomor rekening tujuan transfer' },
            { key: 'payment_account_name', value: 'HIPPAM Korjo Tirto', description: 'Nama pemilik rekening' },
            { key: 'payment_whatsapp_number', value: '081234567890', description: 'Nomor WhatsApp konfirmasi pembayaran admin' },
            {
                key: 'wa_bill_template',
                value: [
                    'Yth. Bpk/Ibu *{nama}* (No. {nomor}),',
                    '',
                    'Berikut rincian tagihan air Korjo Tirto Anda:',
                    '{rincian}',
                    '',
                    'Total Tagihan: *{total}*',
                    'Cek detail & bayar online: {link}',
                    '',
                    'Terima kasih.',
                ].join('\n'),
                description: 'Template pesan WhatsApp tagihan pelanggan',
            },
        ],
    });
    console.log('✔ Pengaturan tarif, rekening demo, dan template WA dibuat.');

    // 3. Akun Admin Demo
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const adminUser = await prisma.users.create({
        data: {
            username: 'admin',
            password: hashedPassword,
            name: 'Admin Korjo Tirto',
            role: 'admin',
            is_active: true,
        },
    });
    console.log('✔ Akun admin siap: username "admin" / password "admin123".');

    // 4. Pelanggan, Meter Reading, Tagihan, Pembayaran, dan Bukti Transfer
    let totalBills = 0;
    let totalPayments = 0;
    let pendingProofs = 0;

    for (let idx = 0; idx < DEMO_CUSTOMERS.length; idx++) {
        const cfg = DEMO_CUSTOMERS[idx];
        const customerNumber = idx + 1;
        let currentMeter = 1200 + idx * 85;
        let totalBillSum = 0;
        let totalPaidSum = 0;
        let latestUnpaidAmount = 0;
        let latestPaidAmount = 0;

        const customer = await prisma.customer.create({
            data: {
                name: cfg.name,
                customerNumber,
                phone: cfg.phone,
                totalBill: 0,
                totalPaid: 0,
                balance: cfg.depositBalance ?? 0,
                lastNotifiedAt: cfg.unpaidMonths > 0 && idx % 2 === 0
                    ? new Date('2026-12-06T09:15:00.000Z')
                    : null,
            },
        });

        for (let pIdx = 0; pIdx < PERIODS.length; pIdx++) {
            const period = PERIODS[pIdx];
            const usage = cfg.usages[pIdx] ?? 12;
            const meterStart = currentMeter;
            const meterEnd = meterStart + usage;
            currentMeter = meterEnd;

            const usageK1 = Math.min(usage, K1_LIMIT);
            const usageK2 = Math.max(0, usage - K1_LIMIT);
            const amountK1 = usageK1 * RATE_K1;
            const amountK2 = usageK2 * RATE_K2;
            const billTotal = ADMIN_FEE + amountK1 + amountK2;

            const isUnpaidSlot = pIdx >= PERIODS.length - cfg.unpaidMonths;
            const isLastMonth = pIdx === PERIODS.length - 1;
            const isPartial = isUnpaidSlot && isLastMonth && Boolean(cfg.partialLastMonth);

            // Older unpaid months (before latest period) accrue late penalty
            const penalty = isUnpaidSlot && !isLastMonth ? PENALTY_RATE : 0;
            const totalDue = billTotal + penalty;

            const paymentStatus = !isUnpaidSlot
                ? 'PAID'
                : isPartial
                    ? 'PARTIAL'
                    : 'UNPAID';

            const amountPaid = paymentStatus === 'PAID'
                ? totalDue
                : paymentStatus === 'PARTIAL'
                    ? Math.min(cfg.partialLastMonth ?? 0, totalDue - 1000)
                    : 0;
            const remaining = Math.max(0, totalDue - amountPaid);

            // Spread payment dates realistically (cluster on 25–30 and 1–4, light mid-month)
            const jitter = ((idx * 3 + pIdx * 5) % 5) - 2;
            const payDay = cfg.payDayBase <= 5
                ? Math.max(1, Math.min(5, cfg.payDayBase + (pIdx % 2)))
                : Math.max(1, Math.min(30, cfg.payDayBase + jitter));
            const paidAt = paymentStatus === 'PAID'
                ? computePaymentDate(period, payDay, idx + pIdx)
                : null;

            const reading = await prisma.meterReading.create({
                data: {
                    customerId: customer.id,
                    period,
                    meterStart,
                    meterEnd,
                    usage,
                },
            });

            const billItems: Array<{ type: string; usage: number; rate: number; amount: number }> = [
                { type: 'ADMIN_FEE', usage: 0, rate: ADMIN_FEE, amount: ADMIN_FEE },
            ];
            if (usageK1 > 0) {
                billItems.push({ type: 'K1', usage: usageK1, rate: RATE_K1, amount: amountK1 });
            }
            if (usageK2 > 0) {
                billItems.push({ type: 'K2', usage: usageK2, rate: RATE_K2, amount: amountK2 });
            }

            await prisma.bill.create({
                data: {
                    meterReadingId: reading.id,
                    totalAmount: billTotal,
                    paymentStatus,
                    penalty,
                    amountPaid,
                    remaining,
                    change: 0,
                    paidAt,
                    items: { create: billItems },
                },
            });

            totalBillSum += billTotal;
            totalPaidSum += amountPaid;
            totalBills += 1;

            if (isUnpaidSlot) {
                latestUnpaidAmount += remaining;
            }
            if (paymentStatus === 'PAID' && isLastMonth) {
                latestPaidAmount = amountPaid;
            }

            if (amountPaid > 0) {
                const isOnline = Boolean(cfg.preferOnlinePayment && pIdx >= PERIODS.length - 3);
                const label = formatPeriodLabel(period);
                const description = paymentStatus === 'PARTIAL'
                    ? `Cicilan: ${label}`
                    : isOnline
                        ? `Pembayaran Online - Lunas: ${label}`
                        : `Lunas: ${label}`;

                await prisma.payment.create({
                    data: {
                        customerId: customer.id,
                        amount: amountPaid,
                        description,
                        createdAt: paidAt ?? computePaymentDate(period, 28, idx),
                    },
                });
                totalPayments += 1;
            }
        }

        await prisma.customer.update({
            where: { id: customer.id },
            data: {
                totalBill: totalBillSum,
                totalPaid: totalPaidSum,
            },
        });

        // 5. Skenario Bukti Pembayaran Online
        if (cfg.proofScenario === 'PENDING' && latestUnpaidAmount > 0) {
            await prisma.paymentProof.create({
                data: {
                    customerId: customer.id,
                    phone: cfg.phone,
                    amount: latestUnpaidAmount,
                    proofUrl: demoProofUrl,
                    originalName: `bukti-transfer-no${customerNumber}.png`,
                    mimeType: 'image/png',
                    note: `Transfer tagihan air a.n. ${cfg.name}`,
                    status: 'PENDING',
                    createdAt: new Date(Date.now() - (idx + 1) * 45 * 60 * 1000),
                },
            });
            pendingProofs += 1;
        } else if (cfg.proofScenario === 'APPROVED' && latestPaidAmount > 0) {
            await prisma.paymentProof.create({
                data: {
                    customerId: customer.id,
                    phone: cfg.phone,
                    amount: latestPaidAmount,
                    proofUrl: demoProofUrl,
                    originalName: `bukti-lunas-no${customerNumber}.png`,
                    mimeType: 'image/png',
                    note: 'Pembayaran via transfer mobile banking',
                    status: 'APPROVED',
                    verifiedBy: adminUser.id,
                    verifiedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
                    notifiedAt: new Date(Date.now() - 23 * 60 * 60 * 1000),
                },
            });
        } else if (cfg.proofScenario === 'REJECTED' && latestUnpaidAmount > 0) {
            await prisma.paymentProof.create({
                data: {
                    customerId: customer.id,
                    phone: cfg.phone,
                    amount: latestUnpaidAmount,
                    proofUrl: demoProofUrl,
                    originalName: `bukti-buram-no${customerNumber}.png`,
                    mimeType: 'image/png',
                    note: 'Mohon dicek admin',
                    status: 'REJECTED',
                    rejectionReason: cfg.rejectionReason ?? 'Bukti transfer tidak terbaca.',
                    verifiedBy: adminUser.id,
                    verifiedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
                },
            });
        }
    }

    console.log('\n✅ Demo Video Seeding Selesai!');
    console.log(`   • Pelanggan : ${DEMO_CUSTOMERS.length} warga dummy (No. 1–${DEMO_CUSTOMERS.length})`);
    console.log(`   • Periode   : ${PERIODS.length} bulan (${PERIODS[0]} s/d ${PERIODS[PERIODS.length - 1]})`);
    console.log(`   • Tagihan   : ${totalBills} tagihan`);
    console.log(`   • Pembayaran: ${totalPayments} transaksi`);
    console.log(`   • Bukti Bayar Pending: ${pendingProofs} pengajuan (siap demo verifikasi)`);
    console.log('\n📋 Panduan Akun & Nomor Pelanggan untuk Video Demo:');
    console.log('   • Login Admin : admin / admin123');
    console.log('   • No. 1 (Ibu Siti Aminah)    : Belum lunas 1 bln + Saldo Rp 5.000 (demo Bayar di Loket + Gunakan Saldo)');
    console.log('   • No. 2 (Bpk. Ahmad Fauzi)   : Belum lunas 1 bln (demo Bayar Online & upload bukti)');
    console.log('   • No. 3 (Ibu Sri Wahyuni)    : Status PENDING (demo bottom bar "Menunggu Konfirmasi" & approve admin)');
    console.log('   • No. 4 (Bpk. Hendra Wijaya) : Tunggakan 4 bln + Lonjakan Air + PENDING');
    console.log('   • No. 5 (Ibu Rina Kartika)   : Bukti REJECTED (demo notifikasi alasan penolakan)');
    console.log('   • No. 6 (Bpk. Budi Santoso)  : Pemakaian 52 m³ (demo tarif progresif K1 + K2)');
    console.log('   • No. 7 (Ibu Dewi Lestari)   : Lunas semua + Anomali 0 m³ + riwayat Transfer');
    console.log('   • No. 8 (Bpk. Agus Pratama)  : Status Sebagian (PARTIAL)');
}

main()
    .catch((err) => {
        console.error('❌ Demo seed gagal:', err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
        await pool.end();
    });

