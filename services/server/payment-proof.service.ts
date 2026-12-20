import prisma from '@/lib/prisma';
import { processCustomerPaymentInTransaction } from '@/services/server/payment.service';

export const PAYMENT_PROOF_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type PaymentProofStatus = typeof PAYMENT_PROOF_STATUSES[number];

export async function listPaymentProofs(status?: PaymentProofStatus) {
    const proofs = await prisma.paymentProof.findMany({
        where: status ? { status } : undefined,
        include: {
            customer: {
                select: { id: true, name: true, customerNumber: true, phone: true },
            },
        },
        orderBy: { createdAt: 'desc' },
    });

    return proofs.map((proof) => ({
        ...proof,
        amount: Number(proof.amount),
    }));
}

export async function getPaymentProof(id: string) {
    const proof = await prisma.paymentProof.findUnique({
        where: { id },
        include: {
            customer: {
                select: { id: true, name: true, customerNumber: true, phone: true },
            },
        },
    });

    return proof ? { ...proof, amount: Number(proof.amount) } : null;
}

export async function getLatestPaymentProofForCustomer(customerId: string) {
    const proof = await prisma.paymentProof.findFirst({
        where: { customerId },
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            amount: true,
            status: true,
            rejectionReason: true,
            createdAt: true,
        },
    });

    return proof ? { ...proof, amount: Number(proof.amount) } : null;
}

export async function createPaymentProof(params: {
    customerId: string;
    phone: string;
    amount: number;
    proofUrl: string;
    originalName: string;
    mimeType: string;
    note?: string;
}) {
    const customer = await prisma.customer.findFirst({
        where: { id: params.customerId, deletedAt: null },
    });
    if (!customer) throw new Error('Customer not found');
    if (!Number.isFinite(params.amount) || params.amount <= 0) {
        throw new Error('Nominal pembayaran tidak valid');
    }

    return prisma.$transaction(async (tx) => {
        // Lock customer row to prevent concurrent duplicate PENDING submissions
        await tx.$executeRaw`
            SELECT id FROM customers
            WHERE id = ${params.customerId}::uuid AND deleted_at IS NULL
            FOR UPDATE
        `;
        const pendingProof = await tx.paymentProof.findFirst({
            where: { customerId: params.customerId, status: 'PENDING' },
            select: { id: true },
        });
        if (pendingProof) {
            throw new Error('Masih ada pengajuan pembayaran yang menunggu konfirmasi admin');
        }
        return tx.paymentProof.create({
            data: {
                customerId: params.customerId,
                phone: params.phone,
                amount: params.amount,
                proofUrl: params.proofUrl,
                originalName: params.originalName,
                mimeType: params.mimeType,
                note: params.note?.trim() || null,
            },
        });
    });
}

export async function approvePaymentProof(id: string, verifiedBy: string) {
    return prisma.$transaction(async (tx) => {
        // Atomically transition PENDING -> APPROVED first to prevent double-approval race conditions.
        // If payment processing below fails, the transaction rolls back to PENDING.
        const claimed = await tx.paymentProof.updateMany({
            where: { id, status: 'PENDING' },
            data: { status: 'APPROVED', verifiedBy, verifiedAt: new Date() },
        });
        if (claimed.count !== 1) {
            throw new Error('Pengajuan pembayaran sudah diproses atau tidak ditemukan');
        }

        const updatedProof = await tx.paymentProof.findUnique({ where: { id } });
        if (!updatedProof) {
            throw new Error('Pengajuan pembayaran tidak ditemukan');
        }

        const result = await processCustomerPaymentInTransaction(tx, {
            customerId: updatedProof.customerId,
            cashAmount: Number(updatedProof.amount),
            saveToDeposit: 0,
            useDeposit: 0,
            isOnline: true,
        });

        return { proof: updatedProof, result };
    });
}

export async function rejectPaymentProof(id: string, verifiedBy: string, rejectionReason: string) {
    const result = await prisma.paymentProof.updateMany({
        where: { id, status: 'PENDING' },
        data: {
            status: 'REJECTED',
            rejectionReason: rejectionReason.trim(),
            verifiedBy,
            verifiedAt: new Date(),
        },
    });
    if (result.count !== 1) {
        throw new Error('Pengajuan pembayaran sudah diproses atau tidak ditemukan');
    }
    return getPaymentProof(id);
}

export async function markPaymentProofNotified(id: string) {
    const proof = await prisma.paymentProof.update({
        where: { id },
        data: { notifiedAt: new Date() },
        include: {
            customer: {
                select: { id: true, name: true, customerNumber: true, phone: true },
            },
        },
    });
    return {
        ...proof,
        amount: Number(proof.amount),
    };
}
