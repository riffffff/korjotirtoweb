import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireAdmin } from '@/lib/auth';
import { getDashboardStats } from '@/services/server/dashboard.service';

/**
 * GET /api/dashboard
 * Get summary statistics for admin dashboard (admin only)
 * Returns: total customers, revenue, outstanding, and stats per period
 */
export async function GET(request: NextRequest) {
    try {
        requireAdmin(request);
        const stats = await getDashboardStats();

        return NextResponse.json({
            success: true,
            data: stats,
        }, {
            headers: {
                'Cache-Control': 'no-store, max-age=0',
            }
        });
    } catch (error) {
        if (error instanceof AuthError) {
            return NextResponse.json(
                { success: false, error: error.message },
                { status: error.status }
            );
        }
        console.error('Error fetching dashboard stats:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch dashboard stats' },
            { status: 500 }
        );
    }
}
