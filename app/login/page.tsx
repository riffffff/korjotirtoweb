'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Logo from '@/components/ui/Logo';
import { useLogin } from '@/hooks/useLogin';
import { ArrowUpRight, Loader2 } from 'lucide-react';

const GMAIL_INBOX_URL = 'https://mail.google.com/mail/u/0/#inbox';

function sanitizeRedirect(raw: string | null): string | undefined {
    if (!raw) return undefined;
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return undefined;
    return trimmed;
}

function GmailMark() {
    return (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M3 7.5v9.75c0 .97.78 1.75 1.75 1.75H6.5V10.7L3 8.1V7.5Z" />
            <path fill="#34A853" d="M17.5 19h1.75c.97 0 1.75-.78 1.75-1.75V7.5v.6l-3.5 2.6V19Z" />
            <path fill="#FBBC05" d="M17.5 5.85v4.85L21 8.1V6.75c0-1.44-1.64-2.26-2.8-1.4l-.7.5Z" />
            <path fill="#EA4335" d="M6.5 10.7V5.85l5.5 4.1 5.5-4.1v4.85L12 14.8l-5.5-4.1Z" />
            <path fill="#C5221F" d="M3 6.75V8.1l3.5 2.6V5.85l-.7-.5C4.64 4.49 3 5.31 3 6.75Z" />
        </svg>
    );
}

function LoginFormContent() {
    const searchParams = useSearchParams();
    const redirectPath = sanitizeRedirect(searchParams.get('redirect'));

    const {
        email,
        setEmail,
        sent,
        sentEmail,
        cooldown,
        error,
        loading,
        devLoading,
        handleRequestMagicLink,
        handleResend,
        handleDevLogin,
        resetForm,
    } = useLogin(redirectPath);

    return (
        <main className="min-h-screen bg-white flex flex-col justify-between px-6 py-8">
            <div aria-hidden="true" />

            <section className="w-full max-w-[340px] mx-auto py-8">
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

                {sent ? (
                    <div className="space-y-6 animate-fade-in">
                        <div className="text-center space-y-2">
                            <h1 className="font-heading text-2xl font-semibold tracking-tight text-neutral-950">
                                Cek kotak masuk
                            </h1>
                            <p className="text-sm text-neutral-500 leading-relaxed">
                                Link masuk dikirim ke{' '}
                                <span className="font-semibold text-neutral-900 break-all">{sentEmail}</span>.
                                Berlaku 15 menit.
                            </p>
                        </div>

                        {error && (
                            <p
                                role="alert"
                                className="text-xs text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg px-3.5 py-2.5 text-center leading-relaxed"
                            >
                                {error}
                            </p>
                        )}

                        <div className="space-y-3">
                            <a
                                href={GMAIL_INBOX_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full h-11 px-4 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-sm font-medium inline-flex items-center justify-between transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                            >
                                <span className="inline-flex items-center gap-2.5">
                                    <GmailMark />
                                    <span>Buka Gmail</span>
                                </span>
                                <ArrowUpRight className="w-4 h-4 text-neutral-400" />
                            </a>

                            <div className="flex items-center justify-between pt-2 text-xs">
                                <button
                                    type="button"
                                    onClick={handleResend}
                                    disabled={cooldown > 0 || loading}
                                    className="font-medium text-neutral-700 hover:text-neutral-950 disabled:text-neutral-400 disabled:cursor-not-allowed transition-colors cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 rounded"
                                >
                                    {loading
                                        ? 'Mengirim ulang...'
                                        : cooldown > 0
                                            ? `Kirim ulang (${cooldown}d)`
                                            : 'Kirim ulang link'}
                                </button>

                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="font-medium text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 rounded"
                                >
                                    Ganti email
                                </button>
                            </div>
                        </div>

                        <p className="text-center text-xs text-neutral-400 pt-1">
                            Belum masuk? Cek folder Spam.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6 animate-fade-in">
                        <div className="text-center space-y-1.5">
                            <h1 className="font-heading text-2xl font-semibold tracking-tight text-neutral-950">
                                Masuk Admin
                            </h1>
                            <p className="text-sm text-neutral-500 leading-relaxed">
                                Masukkan email untuk menerima link masuk.
                            </p>
                        </div>

                        <form onSubmit={handleRequestMagicLink} className="space-y-3">
                            <div>
                                <label htmlFor="email" className="sr-only">
                                    Email admin
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    autoFocus
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="nama@gmail.com"
                                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-neutral-300 hover:border-neutral-400 focus:border-primary-500 focus:ring-3 focus:ring-primary-500/15 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none transition"
                                    required
                                />
                            </div>

                            {error && (
                                <p
                                    role="alert"
                                    className="text-xs text-rose-700 bg-rose-50 border border-rose-200/80 rounded-lg px-3.5 py-2.5 text-center leading-relaxed"
                                >
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                disabled={loading || devLoading}
                                className="w-full h-11 px-4 rounded-lg bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Mengirim...</span>
                                    </>
                                ) : (
                                    <span>Kirim Link Masuk</span>
                                )}
                            </button>

                            {process.env.NODE_ENV === 'development' && (
                                <div className="pt-3 border-t border-dashed border-neutral-200">
                                    <button
                                        type="button"
                                        data-testid="dev-admin-login"
                                        onClick={handleDevLogin}
                                        disabled={loading || devLoading}
                                        className="w-full h-10 px-3.5 rounded-lg border border-amber-300/80 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {devLoading ? (
                                            <>
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                <span>Masuk Admin (Dev)...</span>
                                            </>
                                        ) : (
                                            <span>Masuk Instan tanpa Magic Link (Dev)</span>
                                        )}
                                    </button>
                                </div>
                            )}
                        </form>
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

export default function LoginPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-white flex items-center justify-center p-4">
                    <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
                </div>
            }
        >
            <LoginFormContent />
        </Suspense>
    );
}
