'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Logo from '@/components/ui/Logo';
import { useLogin } from '@/hooks/useLogin';
import {
    AlertCircle,
    ArrowRight,
    Loader2,
    Mail,
    MailCheck,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react';

function sanitizeRedirect(raw: string | null): string | undefined {
    if (!raw) return undefined;
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return undefined;
    return trimmed;
}

function LoginFormContent() {
    const searchParams = useSearchParams();
    const redirectPath = sanitizeRedirect(searchParams.get('redirect'));

    const {
        email,
        setEmail,
        sent,
        sentEmail,
        sentMessage,
        cooldown,
        error,
        loading,
        handleRequestMagicLink,
        handleResend,
        resetForm,
    } = useLogin(redirectPath);

    return (
        <div className="min-h-screen bg-white bg-[radial-gradient(ellipse_at_top,rgba(2,136,209,0.07),transparent_55%)] flex flex-col items-center justify-center px-6 py-12">
            <div className="w-full max-w-88 space-y-6">
                {/* Header */}
                <div className="text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center mx-auto">
                        <Logo size="md" theme="light" showText={false} />
                    </div>
                    <div className="space-y-1">
                        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
                            Masuk Admin
                        </h1>
                        <p className="text-xs text-neutral-500">
                            Korjo Tirto · Sistem Pembayaran Air
                        </p>
                    </div>
                </div>

                {sent ? (
                    <div className="space-y-4">
                        <div className="rounded-2xl bg-neutral-50/80 border border-neutral-200/80 p-5 text-center space-y-3">
                            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
                                <MailCheck className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                                <h2 className="text-base font-bold text-neutral-900">Periksa Kotak Masuk</h2>
                                <p className="text-xs text-neutral-600 leading-relaxed">
                                    {sentMessage}
                                </p>
                            </div>
                            <div className="inline-flex items-center max-w-full rounded-full bg-white border border-neutral-200 px-3 py-1">
                                <span className="text-xs font-medium text-neutral-800 truncate">
                                    {sentEmail}
                                </span>
                            </div>
                            <p className="text-[11px] text-neutral-400">
                                Cek folder Spam jika email belum muncul.
                            </p>
                        </div>

                        {error && (
                            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200/80 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-700 leading-relaxed">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        <div className="space-y-2">
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={cooldown > 0 || loading}
                                className="w-full py-2.5 px-4 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="animate-spin h-4 w-4" />
                                        <span>Mengirim ulang...</span>
                                    </>
                                ) : (
                                    <>
                                        <RefreshCw className="w-4 h-4 text-neutral-500" />
                                        <span>
                                            {cooldown > 0
                                                ? `Kirim ulang dalam ${cooldown}d`
                                                : 'Kirim Ulang Link'}
                                        </span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={resetForm}
                                className="w-full py-2 text-xs font-medium text-neutral-500 hover:text-neutral-800 transition-colors cursor-pointer"
                            >
                                Gunakan email lain
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleRequestMagicLink} className="space-y-3.5">
                        <div className="relative">
                            <Mail className="w-4 h-4 text-neutral-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                aria-label="Email admin"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nama@email.com"
                                className="w-full pl-10 pr-3.5 py-3 bg-neutral-50/70 focus:bg-white border border-neutral-200 hover:border-neutral-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 rounded-xl text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none transition"
                                required
                            />
                        </div>

                        {error && (
                            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200/80 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-700 leading-relaxed">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-xs flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="animate-spin h-4 w-4" />
                                    <span>Mengirim Link...</span>
                                </>
                            ) : (
                                <>
                                    <span>Kirim Link Masuk</span>
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </form>
                )}

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-400 pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Akses khusus pengelola</span>
                </div>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-white flex items-center justify-center p-4">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                </div>
            }
        >
            <LoginFormContent />
        </Suspense>
    );
}
