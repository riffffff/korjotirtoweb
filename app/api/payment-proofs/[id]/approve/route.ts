import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireAdmin } from '@/lib/auth';
import { approvePaymentProof } from '@/services/server/payment-proof.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: RouteParams) {
    try {
        const session = requireAdmin(request);
        const { id } = await params;
        if (!UUID_REGEX.test(id)) {
            return NextResponse.json({ success: false, error: 'ID pengajuan tidak valid' }, { status: 400 });
        }
        const result = await approvePaymentProof(id, session.sub);
        return NextResponse.json({ success: true, data: result.proof, message: 'Pembayaran berhasil dikonfirmasi' });
    } catch (error) {
        if (error instanceof AuthError) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.status });
        }
        console.error('Error approving payment proof:', error);
        const rawMessage = error instanceof Error ? error.message : '';
        if (rawMessage.includes('tidak ditemukan')) {
            return NextResponse.json({ success: false, error: rawMessage }, { status: 404 });
        }
        if (rawMessage.includes('sudah diproses') || rawMessage.includes('Saldo tidak mencukupi')) {
            return NextResponse.json({ success: false, error: rawMessage }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: 'Gagal mengonfirmasi pembayaran' }, { status: 500 });
    }
}
