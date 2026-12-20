'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import Logo from '@/components/ui/Logo';
import { setAuthSession } from '@/hooks/useAuth';
import { authClient } from '@/services/client/auth.client';
import { Loader2 } from 'lucide-react';

const verifyRequests = new Map<string, ReturnType<typeof authClient.verifyMagicLink>>();

function verifyTokenOnce(token: string) {
    let pending = verifyRequests.get(token);
    if (!pending) {
        pending = authClient.verifyMagicLink(token);
        verifyRequests.set(token, pending);
    }
    return pending;
}

function sanitizeRedirect(raw: string | null): string {
    if (!raw) return '/admin/dashboard';
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/admin/dashboard';
    return trimmed;
}

function VerifyContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token')?.trim() || '';
    const redirectTarget = sanitizeRedirect(searchParams.get('redirect'));

    const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(() =>
        token ? 'verifying' : 'error',
    );
    const [errorMessage, setErrorMessage] = useState(() =>
        token ? '' : 'Token link masuk tidak ditemukan atau tidak lengkap.',
    );

    useEffect(() => {
        if (!token) return;

        let active = true;

        void verifyTokenOnce(token)
            .then((data) => {
                if (!active) return;
                if (data?.user) {
                    setAuthSession(data.user);
                }
                setStatus('success');
                router.replace(redirectTarget);
            })
            .catch((err: unknown) => {
                if (!active) return;
                let msg = 'Link masuk tidak valid, sudah digunakan, atau kedaluwarsa.';
                if (axios.isAxiosError(err)) {
                    const serverErr = (err.response?.data as { error?: unknown } | undefined)?.error;
                    if (typeof serverErr === 'string' && serverErr.trim()) {
                        msg = serverErr;
                    }
                }
                setErrorMessage(msg);
                setStatus('error');
            });

        return () => {
            active = false;
        };
    }, [token, redirectTarget, router]);

    return (
        <main className="min-h-screen bg-white flex flex-col justify-between px-6 py-8">
            <div aria-hidden="true" />

            <section className="w-full max-w-[340px] mx-auto py-8 text-center">
                <div className="flex flex-col items-center text-center mb-8">
                    <Link
                        href="/"
                        aria-label="Korjo Tirto Beranda"
                        className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-500"
                    >
                        <Logo size="lg" theme="light" showText={false} />
                    </Link>
                    <span className="mt-2.5 text-xs font-semibold tracking-tight text-neutral-400">
                        Korjo Tirto
                    </span>
                </div>

                {status === 'verifying' && (
                    <div className="space-y-3 animate-fade-in">
                        <Loader2 className="w-5 h-5 animate-spin text-primary-500 mx-auto" />
                        <h1 className="font-heading text-2xl font-semibold tracking-tight text-neutral-950">
                            Memverifikasi tautan
                        </h1>
                        <p className="text-sm text-neutral-500 leading-relaxed">
                            Mohon tunggu sebentar, Anda sedang diarahkan ke dashboard.
                        </p>
                    </div>
                )}

                {status === 'success' && (
                    <div className="space-y-2 animate-fade-in">
                        <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                            Berhasil masuk
                        </p>
                        <h1 className="font-heading text-2xl font-semibold tracking-tight text-neutral-950">
                            Membuka dashboard...
                        </h1>
                        <p className="text-sm text-neutral-500">
                            Sesi admin aktif selama 15 hari.
                        </p>
                    </div>
                )}

                {status === 'error' && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="space-y-2">
                            <p className="text-xs font-medium uppercase tracking-wider text-rose-700">
                                Tautan tidak berlaku
                            </p>
                            <h1 className="font-heading text-2xl font-semibold tracking-tight text-neutral-950">
                                Tidak dapat masuk
                            </h1>
                            <p role="alert" className="text-sm text-neutral-500 leading-relaxed">
                                {errorMessage}
                            </p>
                        </div>

                        <Link
                            href="/login"
                            className="w-full h-11 px-4 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                        >
                            Minta Link Masuk Baru
                        </Link>
                    </div>
                )}
            </section>

            <footer className="text-center">
                <Link
                    href="/"
                    className="text-xs text-neutral-400 hover:text-neutral-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-500 rounded"
                >
                    Kembali ke beranda
                </Link>
            </footer>
        </main>
    );
}

export default function VerifyMagicLinkPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-white flex items-center justify-center p-4">
                    <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
                </div>
            }
        >
            <VerifyContent />
        </Suspense>
    );
}
