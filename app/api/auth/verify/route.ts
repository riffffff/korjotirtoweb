import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireAdmin } from '@/lib/auth';
import { errorResponse, successResponse } from '@/lib/api-response';
import { getClientIp, loginRateLimiter } from '@/lib/rateLimit';
import { verifyAdminPassword } from '@/services/server/auth.service';

export async function POST(request: NextRequest) {
    try {
        const session = requireAdmin(request);
        const clientIp = getClientIp(request);
        const blockStatus = loginRateLimiter.isBlocked(clientIp);
        if (blockStatus.blocked) {
            const minutes = Math.ceil(blockStatus.retryAfterSeconds / 60);
            return NextResponse.json(
                {
                    success: false,
                    error: `Terlalu banyak percobaan gagal. Silakan coba lagi dalam ${minutes} menit.`,
                },
                {
                    status: 429,
                    headers: { 'Retry-After': String(blockStatus.retryAfterSeconds) },
                },
            );
        }

        const body = await request.json().catch(() => ({})) as { password?: unknown };
        if (typeof body.password !== 'string' || body.password.length === 0) {
            return errorResponse('Password harus diisi', 400);
        }

        if (!(await verifyAdminPassword(session.sub, body.password, session.username))) {
            loginRateLimiter.recordFailure(clientIp);
            return errorResponse('Password salah', 401);
        }
        loginRateLimiter.recordSuccess(clientIp);
        return successResponse({ verified: true });
    } catch (error) {
        if (error instanceof AuthError) return errorResponse(error.message, error.status);
        console.error('Password verification error:', error);
        return errorResponse('Gagal memverifikasi password', 500);
    }
}
