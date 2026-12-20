import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { AuthError, requireAdmin } from '@/lib/auth';
import { buildPaymentProofPath, uploadPaymentProof, deleteStoredPaymentProof } from '@/lib/storage';
import { getClientIp, paymentProofUploadLimiter } from '@/lib/rateLimit';
import {
    createPaymentProof,
    getLatestPaymentProofForCustomer,
    listPaymentProofs,
    PAYMENT_PROOF_STATUSES,
    type PaymentProofStatus,
} from '@/services/server/payment-proof.service';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIME_EXTENSIONS: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

function isValidImageSignature(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 12) return false;
    if (mimeType === 'image/jpeg') {
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/png') {
        return (
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47 &&
            buffer[4] === 0x0d &&
            buffer[5] === 0x0a &&
            buffer[6] === 0x1a &&
            buffer[7] === 0x0a
        );
    }
    if (mimeType === 'image/webp') {
        return (
            buffer.toString('ascii', 0, 4) === 'RIFF' &&
            buffer.toString('ascii', 8, 12) === 'WEBP'
        );
    }
    return false;
}

export async function GET(request: NextRequest) {
    try {
        const customerId = request.nextUrl.searchParams.get('customerId');
        if (customerId) {
            if (!UUID_REGEX.test(customerId)) {
                return NextResponse.json({ success: false, error: 'ID pelanggan tidak valid' }, { status: 400 });
            }
            return NextResponse.json({ success: true, data: await getLatestPaymentProofForCustomer(customerId) });
        }
        requireAdmin(request);
        const status = request.nextUrl.searchParams.get('status') as PaymentProofStatus | null;
        if (status && !PAYMENT_PROOF_STATUSES.includes(status)) {
            return NextResponse.json({ success: false, error: 'Status tidak valid' }, { status: 400 });
        }
        return NextResponse.json({ success: true, data: await listPaymentProofs(status || undefined) });
    } catch (error) {
        if (error instanceof AuthError) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.status });
        }
        console.error('Error fetching payment proofs:', error);
        return NextResponse.json({ success: false, error: 'Gagal memuat bukti pembayaran' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request);
        const limitStatus = paymentProofUploadLimiter.consume(clientIp);
        if (!limitStatus.success) {
            const minutes = Math.ceil(limitStatus.retryAfterSeconds / 60);
            return NextResponse.json(
                { success: false, error: `Terlalu banyak permintaan unggah bukti pembayaran. Silakan coba lagi dalam ${minutes} menit.` },
                {
                    status: 429,
                    headers: { 'Retry-After': String(limitStatus.retryAfterSeconds) },
                }
            );
        }

        const formData = await request.formData();
        const customerId = String(formData.get('customerId') || '');
        const phone = String(formData.get('phone') || '').trim();
        const amount = Number(formData.get('amount'));
        const note = String(formData.get('note') || '');
        const proof = formData.get('proof');

        if (!customerId || !UUID_REGEX.test(customerId)) {
            return NextResponse.json({ success: false, error: 'ID pelanggan tidak valid' }, { status: 400 });
        }
        if (!phone || !/^[0-9+\-\s()]{8,20}$/.test(phone)) {
            return NextResponse.json({ success: false, error: 'Nomor telepon tidak valid' }, { status: 400 });
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            return NextResponse.json({ success: false, error: 'Nominal pembayaran tidak valid' }, { status: 400 });
        }
        if (!(proof instanceof File) || !MIME_EXTENSIONS[proof.type]) {
            return NextResponse.json({ success: false, error: 'Bukti pembayaran harus berupa JPG, PNG, atau WEBP' }, { status: 400 });
        }
        if (proof.size <= 0 || proof.size > MAX_FILE_SIZE) {
            return NextResponse.json({ success: false, error: 'Ukuran bukti pembayaran maksimal 5 MB' }, { status: 400 });
        }

        const customer = await prisma.customer.findFirst({
            where: { id: customerId, deletedAt: null },
            select: { id: true, customerNumber: true, name: true },
        });
        if (!customer) {
            return NextResponse.json({ success: false, error: 'Pelanggan tidak ditemukan' }, { status: 404 });
        }

        const buffer = Buffer.from(await proof.arrayBuffer());
        if (!isValidImageSignature(buffer, proof.type)) {
            return NextResponse.json(
                { success: false, error: 'Isi file tidak valid. Unggah gambar JPG, PNG, atau WEBP asli.' },
                { status: 400 }
            );
        }

        const extension = MIME_EXTENSIONS[proof.type];
        const objectPath = buildPaymentProofPath({
            customerNumber: customer.customerNumber,
            customerName: customer.name,
            uniqueId: randomUUID(),
            extension,
        });
        const { url: proofUrl } = await uploadPaymentProof(objectPath, buffer, proof.type);

        let result: Awaited<ReturnType<typeof createPaymentProof>>;
        try {
            result = await createPaymentProof({
                customerId,
                phone,
                amount,
                proofUrl,
                originalName: proof.name,
                mimeType: proof.type,
                note,
            });
        } catch (error) {
            await deleteStoredPaymentProof(proofUrl).catch((cleanupError) => {
                console.error('Failed to cleanup payment proof:', cleanupError);
            });
            throw error;
        }

        return NextResponse.json({
            success: true,
            data: { id: result.id, status: result.status },
            message: 'Bukti pembayaran berhasil dikirim dan menunggu verifikasi admin',
        }, { status: 201 });
    } catch (error) {
        console.error('Error creating payment proof:', error);
        const rawMessage = error instanceof Error ? error.message : '';
        if (rawMessage.includes('menunggu konfirmasi')) {
            return NextResponse.json(
                { success: false, error: 'Masih ada pengajuan pembayaran yang menunggu konfirmasi admin' },
                { status: 409 },
            );
        }
        if (rawMessage.includes('Supabase Storage') || rawMessage.includes('belum dikonfigurasi')) {
            return NextResponse.json(
                { success: false, error: 'Layanan penyimpanan bukti pembayaran belum siap. Silakan hubungi admin.' },
                { status: 500 },
            );
        }
        return NextResponse.json(
            { success: false, error: 'Gagal mengirim bukti pembayaran' },
            { status: 500 },
        );
    }
}
