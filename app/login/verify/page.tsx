'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import Logo from '@/components/ui/Logo';
import { setAuthSession } from '@/hooks/useAuth';
import { authClient } from '@/services/client/auth.client';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';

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
        <div className="min-h-screen bg-white bg-[radial-gradient(ellipse_at_top,rgba(2,136,209,0.07),transparent_55%)] flex flex-col items-center justify-center px-6 py-12">
            <div className="w-full max-w-88 space-y-6">
                <div className="text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center mx-auto">
                        <Logo size="md" theme="light" showText={false} />
                    </div>
                    <div className="space-y-1">
                        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
                            Verifikasi Admin
                        </h1>
                        <p className="text-xs text-neutral-500">
                            Korjo Tirto · Sistem Pembayaran Air
                        </p>
                    </div>
                </div>

                {status === 'verifying' && (
                    <div className="py-4 text-center space-y-3">
                        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
                            <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-base font-bold text-neutral-900">Memverifikasi Link Masuk...</h2>
                            <p className="text-xs text-neutral-500 leading-relaxed">
                                Mohon tunggu sebentar, Anda sedang diarahkan ke dashboard admin.
                            </p>
                        </div>
                    </div>
                )}

                {status === 'success' && (
                    <div className="py-4 text-center space-y-3">
                        <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-base font-bold text-neutral-900">Berhasil Masuk!</h2>
                            <p className="text-xs text-neutral-500">Mengarahkan ke dashboard admin...</p>
                        </div>
                    </div>
                )}

                {status === 'error' && (
                    <div className="space-y-4">
                        <div className="rounded-xl border border-rose-200/80 bg-rose-50/80 p-4 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                            <div className="space-y-1">
                                <h2 className="text-sm font-bold text-rose-900">Link Tidak Berlaku</h2>
                                <p className="text-xs text-rose-700 leading-relaxed">{errorMessage}</p>
                            </div>
                        </div>
                        <Link
                            href="/login"
                            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-xs flex items-center justify-center gap-2 transition"
                        >
                            <span>Minta Link Masuk Baru</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                )}

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-400 pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Akses khusus pengelola</span>
                </div>
            </div>
        </div>
    );
}

export default function VerifyMagicLinkPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-white flex items-center justify-center p-4">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                </div>
            }
        >
            <VerifyContent />
        </Suspense>
    );
}
