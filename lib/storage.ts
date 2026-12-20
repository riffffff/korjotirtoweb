import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

interface StorageUploadResult {
    url: string;
    storageType: 'supabase' | 'local';
}

const BUCKET_NAME = 'payment-proofs';

function getSupabaseConfig() {
    const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || '').trim();

    if (!rawUrl || !key) {
        return null;
    }

    const url = rawUrl
        .replace(/\/rest\/v1\/?$/i, '')
        .replace(/\/+$/, '');

    return {
        url,
        key,
    };
}

function buildSupabaseAuthHeaders(key: string): Record<string, string> {
    if (key.startsWith('sb_secret_')) {
        return { apikey: key };
    }
    return {
        Authorization: `Bearer ${key}`,
        apikey: key,
    };
}

function slugifySegment(value: string): string {
    const slug = value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return slug || 'pelanggan';
}

function formatWibTimestamp(date = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    }).formatToParts(date);

    const get = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((part) => part.type === type)?.value ?? '00';

    return `${get('year')}-${get('month')}-${get('day')}_${get('hour')}${get('minute')}${get('second')}`;
}

/**
 * Builds a structured storage path: "<003-nama-pelanggan>/<YYYY-MM-DD_HHmmss_shortId>.<ext>"
 */
export function buildPaymentProofPath(params: {
    customerNumber: number;
    customerName: string;
    uniqueId: string;
    extension: string;
}): string {
    const paddedNumber = String(params.customerNumber).padStart(3, '0');
    const folderName = `${paddedNumber}-${slugifySegment(params.customerName)}`;
    const shortId = params.uniqueId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
    const fileName = `${formatWibTimestamp()}_${shortId}.${params.extension}`;
    return `${folderName}/${fileName}`;
}

/**
 * Uploads a payment proof image buffer to Supabase Storage (production),
 * with an automatic fallback to local filesystem storage (/public/uploads)
 * if Supabase environment variables are missing or unconfigured.
 */
export async function uploadPaymentProof(
    objectPath: string,
    buffer: Buffer,
    mimeType: string
): Promise<StorageUploadResult> {
    const normalizedPath = objectPath.replace(/^\/+/, '');
    const supabase = getSupabaseConfig();

    const isReadOnlyProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';

    if (supabase) {
        try {
            const uploadEndpoint = `${supabase.url}/storage/v1/object/${BUCKET_NAME}/${normalizedPath}`;
            const res = await fetch(uploadEndpoint, {
                method: 'POST',
                headers: {
                    ...buildSupabaseAuthHeaders(supabase.key),
                    'Content-Type': mimeType,
                    'x-upsert': 'true',
                },
                body: new Uint8Array(buffer),
            });

            if (res.ok) {
                const publicUrl = `${supabase.url}/storage/v1/object/public/${BUCKET_NAME}/${normalizedPath}`;
                return {
                    url: publicUrl,
                    storageType: 'supabase',
                };
            }

            const errorText = await res.text();
            if (isReadOnlyProd) {
                throw new Error(`Gagal mengunggah bukti pembayaran ke Supabase Storage (${res.status})`);
            }
            console.warn(`Supabase Storage upload returned ${res.status}: ${errorText}. Falling back to local storage.`);
        } catch (supabaseError) {
            if (isReadOnlyProd) {
                throw supabaseError instanceof Error
                    ? supabaseError
                    : new Error('Gagal mengunggah bukti pembayaran ke Supabase Storage');
            }
            console.warn('Failed to upload to Supabase Storage, falling back to local:', supabaseError);
        }
    } else if (isReadOnlyProd) {
        throw new Error('Storage bukti pembayaran (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY) belum dikonfigurasi');
    }

    // Local filesystem storage fallback (development only)
    const localFilePath = path.join(process.cwd(), 'public', 'uploads', 'payment-proofs', ...normalizedPath.split('/'));
    await mkdir(path.dirname(localFilePath), { recursive: true });
    await writeFile(localFilePath, buffer);

    return {
        url: `/uploads/payment-proofs/${normalizedPath}`,
        storageType: 'local',
    };
}

/**
 * Deletes a stored payment proof file if the database record creation fails or is cleaned up.
 */
export async function deleteStoredPaymentProof(proofUrl: string): Promise<void> {
    const supabase = getSupabaseConfig();

    if (supabase && proofUrl.startsWith('http') && proofUrl.includes(`/${BUCKET_NAME}/`)) {
        try {
            const objectPath = proofUrl.split(`/${BUCKET_NAME}/`).pop();
            if (objectPath) {
                const deleteEndpoint = `${supabase.url}/storage/v1/object/${BUCKET_NAME}/${objectPath}`;
                await fetch(deleteEndpoint, {
                    method: 'DELETE',
                    headers: buildSupabaseAuthHeaders(supabase.key),
                });
            }
            return;
        } catch (err) {
            console.error('Failed to delete from Supabase Storage:', err);
        }
    }

    if (proofUrl.startsWith('/uploads/payment-proofs/') && !proofUrl.includes('..')) {
        const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads', 'payment-proofs');
        const localPath = path.resolve(process.cwd(), 'public', proofUrl.replace(/^\/+/, ''));
        if (localPath.startsWith(uploadsRoot + path.sep)) {
            await unlink(localPath).catch(() => {});
        }
    }
}
