import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireAdmin } from '@/lib/auth';
import { rejectPaymentProof } from '@/services/server/payment-proof.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: RouteParams) {
    try {
        const session = requireAdmin(request);
        const { id } = await params;
        if (!UUID_REGEX.test(id)) {
            return NextResponse.json({ success: false, error: 'ID pengajuan tidak valid' }, { status: 400 });
        }
        const body = await request.json().catch(() => ({}));
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        if (!reason) {
            return NextResponse.json({ success: false, error: 'Alasan penolakan wajib diisi' }, { status: 400 });
        }
        const proof = await rejectPaymentProof(id, session.sub, reason);
        return NextResponse.json({ success: true, data: proof, message: 'Bukti pembayaran ditolak' });
    } catch (error) {
        if (error instanceof AuthError) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.status });
        }
        console.error('Error rejecting payment proof:', error);
        const rawMessage = error instanceof Error ? error.message : '';
        if (rawMessage.includes('tidak ditemukan')) {
            return NextResponse.json({ success: false, error: rawMessage }, { status: 404 });
        }
        if (rawMessage.includes('sudah diproses')) {
            return NextResponse.json({ success: false, error: rawMessage }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: 'Gagal menolak pembayaran' }, { status: 500 });
    }
}
