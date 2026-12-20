import prisma from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { allocatePaymentFifo, calculateBillPenalty } from '@/lib/billing';
import { getBillingConfig } from '@/services/server/setting.service';

function periodName(period: string) {
    const [year, month] = period.split('-');
    const names = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${names[Number(month) - 1] ?? month} ${year}`;
}

type PaymentTransaction = Prisma.TransactionClient;

export async function processCustomerPaymentInTransaction(tx: PaymentTransaction, params: {
    customerId: string;
    cashAmount: number;
    saveToDeposit: number;
    useDeposit: number;
    isOnline?: boolean;
    penaltyFee?: number;
}) {
        // Serialize concurrent payments for the same customer to prevent race conditions / lost updates
        await tx.$executeRaw`
            SELECT id FROM customers
            WHERE id = ${params.customerId}::uuid AND deleted_at IS NULL
            FOR UPDATE
        `;

        const customer = await tx.customer.findFirst({ where: { id: params.customerId, deletedAt: null } });
        if (!customer) throw new Error('Customer not found');
        if (params.useDeposit > Number(customer.balance)) throw new Error('Saldo tidak mencukupi');

        const penaltyFee = params.penaltyFee ?? (await getBillingConfig()).PENALTY_FEE;

        const bills = await tx.bill.findMany({
            where: {
                deletedAt: null,
                paymentStatus: { not: 'PAID' },
                meterReading: { customerId: params.customerId, deletedAt: null },
            },
            include: { meterReading: true },
            orderBy: { meterReading: { period: 'asc' } },
        });

        // Always calculate FIFO from chronological unpaid/partial bill history.
        // Already-PAID bills are excluded so historical paid periods are never re-penalized.
        const outstandingBills = bills
            .map((bill) => {
                const status = bill.paymentStatus === 'PARTIAL' ? 'PARTIAL' as const : 'UNPAID' as const;
                const penalty = calculateBillPenalty(
                    bill.meterReading.period,
                    status,
                    bill.paidAt,
                    penaltyFee,
                );
                return {
                    id: bill.id,
                    period: bill.meterReading.period,
                    totalAmount: Number(bill.totalAmount),
                    amountPaid: Number(bill.amountPaid),
                    penalty,
                };
            })
            .filter((bill) => bill.totalAmount + bill.penalty - bill.amountPaid > 0);

        const allocation = allocatePaymentFifo(
            outstandingBills,
            params.cashAmount + params.useDeposit,
        );
        if (params.saveToDeposit > allocation.change) throw new Error('Simpan ke saldo melebihi kembalian');

        for (const updated of allocation.bills) {
            await tx.bill.update({
                where: { id: String(updated.id) },
                data: {
                    amountPaid: updated.amountPaid,
                    remaining: updated.remaining,
                    penalty: updated.penalty,
                    paymentStatus: updated.paymentStatus,
                    paidAt: updated.paymentStatus === 'PAID' ? new Date() : null,
                },
            });
        }
        const depositBalance = Number(customer.balance) - params.useDeposit + params.saveToDeposit;
        const totalPaid = Number(customer.totalPaid) + allocation.allocatedAmount;
        const paidPeriods = allocation.bills
            .filter((bill) => bill.paymentStatus === 'PAID')
            .map((bill) => periodName(bill.period));
        const baseDescription = paidPeriods.length
            ? `Lunas: ${paidPeriods.join(', ')}`
            : 'Pembayaran';
        const description = params.isOnline
            ? paidPeriods.length
                ? `Pembayaran Online - ${baseDescription}`
                : 'Pembayaran Online'
            : baseDescription;
        const updatedCustomer = await tx.customer.update({
            where: { id: params.customerId },
            data: { totalPaid, balance: depositBalance },
        });
        await tx.payment.create({
            data: {
                customerId: params.customerId,
                amount: allocation.allocatedAmount - params.useDeposit + params.saveToDeposit,
                description,
            },
        });
        return {
            customer: updatedCustomer,
            allocation,
            cashChange: allocation.change - params.saveToDeposit,
            savedToDeposit: params.saveToDeposit,
        };
}

export async function processCustomerPayment(params: {
    customerId: string;
    cashAmount: number;
    saveToDeposit: number;
    useDeposit: number;
}) {
    return prisma.$transaction((tx) => processCustomerPaymentInTransaction(tx, params));
}
