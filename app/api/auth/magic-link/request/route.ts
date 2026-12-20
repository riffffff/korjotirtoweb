import { NextRequest, NextResponse } from 'next/server';
import { sendMagicLinkEmail } from '@/lib/email';
import { getClientIp, magicLinkRateLimiter } from '@/lib/rateLimit';
import { createMagicLinkToken, isAllowedAdminEmail } from '@/services/server/magic-link.service';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUCCESS_MESSAGE = 'Link masuk telah dikirim ke kotak masuk Anda.';

function sanitizeRedirectPath(rawRedirect: unknown): string | null {
    if (typeof rawRedirect !== 'string') return null;
    const trimmed = rawRedirect.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
    return trimmed;
}

export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request);
        const limitStatus = magicLinkRateLimiter.consume(clientIp);
        if (!limitStatus.success) {
            const minutes = Math.ceil(limitStatus.retryAfterSeconds / 60);
            return NextResponse.json(
                {
                    success: false,
                    error: `Terlalu banyak permintaan link masuk. Silakan coba lagi dalam ${minutes} menit.`,
                },
                {
                    status: 429,
                    headers: { 'Retry-After': String(limitStatus.retryAfterSeconds) },
                },
            );
        }

        const body = await request.json().catch(() => ({}));
        const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (!email || !EMAIL_REGEX.test(email)) {
            return NextResponse.json(
                { success: false, error: 'Masukkan alamat email yang valid.' },
                { status: 400 },
            );
        }

        const safeRedirect = sanitizeRedirectPath(body?.redirect);

        if (!isAllowedAdminEmail(email)) {
            return NextResponse.json(
                { success: false, error: 'Email ini tidak terdaftar sebagai admin.' },
                { status: 403 },
            );
        }

        const token = await createMagicLinkToken(email);
        const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin).replace(/\/+$/, '');
        const verifyParams = new URLSearchParams({ token });
        if (safeRedirect) {
            verifyParams.set('redirect', safeRedirect);
        }
        const magicLinkUrl = `${baseUrl}/login/verify?${verifyParams.toString()}`;

        await sendMagicLinkEmail({ to: email, magicLinkUrl });

        return NextResponse.json({
            success: true,
            message: SUCCESS_MESSAGE,
        });
    } catch (error) {
        console.error('Magic link request error:', error);
        return NextResponse.json(
            { success: false, error: 'Gagal mengirim link masuk. Periksa konfigurasi email server.' },
            { status: 500 },
        );
    }
}

