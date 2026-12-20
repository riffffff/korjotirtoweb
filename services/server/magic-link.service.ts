import { createHash, randomBytes } from 'node:crypto';
import prisma from '@/lib/prisma';

const TOKEN_TTL_MS = 15 * 60 * 1000;

function hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

/**
 * Checks whether an email address is listed in ADMIN_EMAILS (comma-separated).
 */
export function isAllowedAdminEmail(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;

    const allowed = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);

    return allowed.includes(normalized);
}

/**
 * Creates a single-use magic link token valid for 15 minutes and returns the raw token.
 */
export async function createMagicLinkToken(email: string): Promise<string> {
    const normalizedEmail = email.trim().toLowerCase();
    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(token);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS);

    await prisma.magicLinkToken.deleteMany({
        where: {
            email: normalizedEmail,
            OR: [{ usedAt: { not: null } }, { expiresAt: { lte: now } }],
        },
    });

    await prisma.magicLinkToken.create({
        data: {
            email: normalizedEmail,
            tokenHash,
            expiresAt,
        },
    });

    return token;
}

/**
 * Atomically consumes a single-use magic link token and returns the active admin user if valid.
 */
export async function consumeMagicLinkToken(token: string) {
    const trimmed = token.trim();
    if (!trimmed) return null;

    const now = new Date();
    const tokenHash = hashToken(trimmed);

    const record = await prisma.magicLinkToken.findFirst({
        where: {
            tokenHash,
            usedAt: null,
            expiresAt: { gt: now },
        },
        select: { id: true, email: true },
    });

    if (!record) return null;

    const consumed = await prisma.magicLinkToken.updateMany({
        where: {
            id: record.id,
            usedAt: null,
            expiresAt: { gt: now },
        },
        data: { usedAt: now },
    });

    if (consumed.count !== 1) return null;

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

    if (!adminUser) {
        return {
            id: '00000000-0000-0000-0000-000000000000',
            username: record.email,
            name: 'Administrator',
            role: 'admin' as const,
        };
    }

    return {
        id: adminUser.id,
        username: adminUser.username,
        name: adminUser.name,
        role: 'admin' as const,
    };
}

