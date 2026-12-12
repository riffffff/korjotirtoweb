import { NextResponse, type NextRequest } from 'next/server';

const textEncoder = new TextEncoder();

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
    const base64 = base64Url
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
    const binary = atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

async function isSessionValid(token: string): Promise<boolean> {
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 32) return false;

    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [body, signature] = parts;
    if (!body || !signature) return false;

    try {
        const key = await crypto.subtle.importKey(
            'raw',
            textEncoder.encode(secret),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['verify'],
        );
        const signatureBytes = base64UrlToUint8Array(signature);
        const isSignatureValid = await crypto.subtle.verify(
            'HMAC',
            key,
            signatureBytes,
            textEncoder.encode(body),
        );
        if (!isSignatureValid) return false;

        const payloadBytes = base64UrlToUint8Array(body);
        const payload = JSON.parse(new TextDecoder().decode(payloadBytes));

        if (
            payload.role !== 'admin' ||
            typeof payload.sub !== 'string' ||
            typeof payload.exp !== 'number' ||
            payload.exp <= Math.floor(Date.now() / 1000)
        ) {
            return false;
        }

        return true;
    } catch {
        return false;
    }
}

export async function middleware(request: NextRequest) {
    const { pathname, search } = request.nextUrl;

    // Proteksi rute admin di level server/middleware dengan verifikasi HMAC
    if (pathname.startsWith('/admin')) {
        const sessionCookie = request.cookies.get('korjo_session')?.value;

        if (!sessionCookie || !(await isSessionValid(sessionCookie))) {
            const loginUrl = request.nextUrl.clone();
            loginUrl.pathname = '/login';
            loginUrl.search = `?redirect=${encodeURIComponent(pathname + search)}`;
            const response = NextResponse.redirect(loginUrl);
            if (sessionCookie) {
                response.cookies.delete('korjo_session');
            }
            return response;
        }
    }

    if (pathname.startsWith('/customers/')) {
        const identifier = pathname.replace('/customers/', '');

        if (!identifier || identifier.includes('/')) {
            return NextResponse.next();
        }

        const targetUrl = request.nextUrl.clone();
        targetUrl.pathname = `/customerNumber/${identifier}`;
        targetUrl.search = search;

        return NextResponse.redirect(targetUrl, 308);
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/admin/:path*', '/customers/:path*'],
};
