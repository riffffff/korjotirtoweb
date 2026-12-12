interface SendMagicLinkEmailParams {
    to: string;
    magicLinkUrl: string;
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export async function sendMagicLinkEmail({ to, magicLinkUrl }: SendMagicLinkEmailParams) {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.EMAIL_FROM?.trim() || 'Korjo Tirto <onboarding@resend.dev>';

    if (!apiKey) {
        if (process.env.NODE_ENV !== 'production') {
            console.log(`[DEV MAGIC LINK] ${to} -> ${magicLinkUrl}`);
            return { sent: true as const, mode: 'console' as const };
        }
        throw new Error('RESEND_API_KEY belum dikonfigurasi');
    }

    const safeUrl = escapeHtml(magicLinkUrl);
    const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #f8fafc; border-radius: 16px;">
            <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
                <h1 style="margin: 0 0 8px; font-size: 20px; color: #0f172a;">Link Masuk Admin — Korjo Tirto</h1>
                <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
                    Klik tombol di bawah ini untuk masuk ke dashboard admin Korjo Tirto. Link ini hanya berlaku satu kali selama <strong>15 menit</strong>.
                </p>
                <a href="${safeUrl}" style="display: inline-block; padding: 12px 24px; background: #0288d1; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 10px;">
                    Masuk ke Dashboard Admin
                </a>
                <p style="margin: 20px 0 6px; font-size: 12px; color: #64748b;">
                    Jika tombol tidak berfungsi, salin tautan berikut ke browser Anda:
                </p>
                <p style="margin: 0; font-size: 12px; word-break: break-all; color: #0288d1;">
                    ${safeUrl}
                </p>
                <hr style="margin: 20px 0; border: 0; border-top: 1px solid #e2e8f0;" />
                <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                    Jika Anda tidak merasa meminta link masuk ini, abaikan email ini.
                </p>
            </div>
        </div>
    `.trim();

    const text = [
        'Link Masuk Admin — Korjo Tirto',
        '',
        'Klik atau salin tautan berikut untuk masuk ke dashboard admin (berlaku 15 menit, satu kali pakai):',
        magicLinkUrl,
        '',
        'Jika Anda tidak merasa meminta link masuk ini, abaikan email ini.',
    ].join('\n');

    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            from,
            to: [to],
            subject: 'Link Masuk Admin — Korjo Tirto',
            html,
            text,
        }),
    });

    if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        throw new Error(`Gagal mengirim email Resend (${response.status}): ${errorBody}`);
    }

    return { sent: true as const, mode: 'resend' as const };
}

