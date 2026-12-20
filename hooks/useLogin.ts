import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { authClient } from '@/services/client/auth.client';
import { setAuthSession } from '@/hooks/useAuth';

const RESEND_COOLDOWN_SECONDS = 60;

function extractErrorMessage(err: unknown, fallback: string): string {
    if (axios.isAxiosError(err)) {
        const data = err.response?.data as { error?: unknown; message?: unknown } | undefined;
        if (typeof data?.error === 'string' && data.error.trim()) return data.error;
        if (typeof data?.message === 'string' && data.message.trim()) return data.message;
    }
    if (err instanceof Error && err.message.trim()) return err.message;
    return fallback;
}

export function useLogin(redirectPath?: string) {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState(false);
    const [sentEmail, setSentEmail] = useState('');
    const [sentMessage, setSentMessage] = useState('');
    const [cooldown, setCooldown] = useState(0);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [devLoading, setDevLoading] = useState(false);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    const sendMagicLink = async (targetEmail: string): Promise<boolean> => {
        const trimmed = targetEmail.trim();
        if (!trimmed) return false;

        setError('');
        setLoading(true);
        try {
            const result = await authClient.requestMagicLink(trimmed, redirectPath);
            setSent(true);
            setSentEmail(trimmed);
            setSentMessage(
                typeof result?.message === 'string'
                    ? result.message
                    : 'Link masuk telah dikirim ke kotak masuk Anda.',
            );
            setCooldown(RESEND_COOLDOWN_SECONDS);
            return true;
        } catch (err) {
            setError(extractErrorMessage(err, 'Gagal mengirim link masuk. Silakan coba lagi.'));
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleRequestMagicLink = async (e: React.FormEvent) => {
        e.preventDefault();
        await sendMagicLink(email);
    };

    const handleResend = async () => {
        if (cooldown > 0 || loading || !sentEmail) return;
        await sendMagicLink(sentEmail);
    };

    const handleDevLogin = async () => {
        if (process.env.NODE_ENV !== 'development') return;
        setError('');
        setDevLoading(true);
        try {
            const result = await authClient.devLogin();
            if (result?.user) {
                setAuthSession(result.user);
            }
            router.replace(redirectPath || '/admin/dashboard');
        } catch (err) {
            setError(extractErrorMessage(err, 'Gagal masuk mode development.'));
        } finally {
            setDevLoading(false);
        }
    };

    const resetForm = () => {
        setSent(false);
        setSentMessage('');
        setError('');
        setCooldown(0);
    };

    return {
        email,
        setEmail,
        sent,
        sentEmail,
        sentMessage,
        cooldown,
        error,
        loading,
        devLoading,
        handleRequestMagicLink,
        handleResend,
        handleDevLogin,
        resetForm,
    };
}
