import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { authCookie, createSessionToken } from '@/lib/auth';

export async function POST() {
    if (process.env.NODE_ENV !== 'development' || process.env.VERCEL === '1') {
        return NextResponse.json(
            { success: false, error: 'Not found' },
            { status: 404 },
        );
    }

    try {
        const adminUser = await prisma.users.findFirst({
            where: { role: 'admin', is_active: true },
            orderBy: { created_at: 'asc' },
            select: {
                id: true,
                username: true,
                name: true,
                role: true,
            },
        });

        const user = adminUser
            ? {
                  id: adminUser.id,
                  username: adminUser.username,
                  name: adminUser.name,
                  role: 'admin' as const,
              }
            : {
                  id: '00000000-0000-0000-0000-000000000000',
                  username: 'dev-admin',
                  name: 'Dev Administrator',
                  role: 'admin' as const,
              };

        const sessionToken = createSessionToken({
            sub: user.id,
            username: user.username,
            role: 'admin',
        });

        const response = NextResponse.json({
            success: true,
            user,
        });

        response.cookies.set({
            name: authCookie.name,
            value: sessionToken,
            httpOnly: true,
            secure: false,
            sameSite: 'lax',
            path: '/',
            maxAge: authCookie.maxAge,
        });

        return response;
    } catch (error) {
        console.error('Dev login error:', error);
        return NextResponse.json(
            { success: false, error: 'Gagal masuk mode development.' },
            { status: 500 },
        );
    }
}
