import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireAdmin } from '@/lib/auth';
import { markPaymentProofNotified } from '@/services/server/payment-proof.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteParams) {
    try {
        requireAdmin(request);
        const { id } = await params;
        if (!UUID_REGEX.test(id)) {
            return NextResponse.json({ success: false, error: 'ID pengajuan tidak valid' }, { status: 400 });
        }
        const proof = await markPaymentProofNotified(id);
        return NextResponse.json({ success: true, data: proof, message: 'Status notifikasi WhatsApp berhasil diperbarui' });
    } catch (error) {
        if (error instanceof AuthError) {
            return NextResponse.json({ success: false, error: error.message }, { status: error.status });
        }
        console.error('Error marking payment proof notified:', error);
        const rawMessage = error instanceof Error ? error.message : '';
        if (rawMessage.includes('tidak ditemukan')) {
            return NextResponse.json({ success: false, error: rawMessage }, { status: 404 });
        }
        if (rawMessage.includes('sudah diproses')) {
            return NextResponse.json({ success: false, error: rawMessage }, { status: 400 });
        }
        return NextResponse.json({ success: false, error: 'Gagal memperbarui status notifikasi' }, { status: 500 });
    }
}

export async function POST(request: NextRequest, context: RouteParams) {
    return PATCH(request, context);
}

