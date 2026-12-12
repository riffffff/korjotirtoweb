import { NextRequest, NextResponse } from 'next/server';
import { authCookie, createSessionToken } from '@/lib/auth';
import { consumeMagicLinkToken } from '@/services/server/magic-link.service';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json().catch(() => ({}));
        const token = typeof body?.token === 'string' ? body.token.trim() : '';

        if (!token) {
            return NextResponse.json(
                { success: false, error: 'Token link masuk tidak ditemukan.' },
                { status: 400 },
            );
        }

        const user = await consumeMagicLinkToken(token);
        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Link masuk tidak valid, sudah digunakan, atau kedaluwarsa.' },
                { status: 401 },
            );
        }

        const sessionToken = createSessionToken({
            sub: user.id.toString(),
            username: user.username,
            role: 'admin',
        });

        const response = NextResponse.json({
            success: true,
            user: {
                id: user.id,
                username: user.username,
                name: user.name,
                role: user.role,
            },
        });

        response.cookies.set({
            name: authCookie.name,
            value: sessionToken,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: authCookie.maxAge,
        });

        return response;
    } catch (error) {
        console.error('Magic link verify error:', error);
        return NextResponse.json(
            { success: false, error: 'Terjadi kesalahan saat memverifikasi link masuk.' },
            { status: 500 },
        );
    }
}

