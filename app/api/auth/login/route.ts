import { NextResponse } from 'next/server';

export async function POST() {
    return NextResponse.json(
        {
            success: false,
            error: 'Login dengan password telah dinonaktifkan. Silakan gunakan Magic Link di halaman /login.',
        },
        { status: 410 },
    );
}
