'use client';

import { useState, useEffect, useCallback, useContext } from 'react';
import { authClient } from '@/services/client/auth.client';
import {
    AuthContext,
    clearAuthSession,
    getClientSessionCache,
    invalidateAuthSession,
    loadClientSession,
    setAuthSession,
    subscribeAuthSession,
    type AuthUser,
} from '@/context/AuthContext';

export { setAuthSession, clearAuthSession, invalidateAuthSession };

export function useAuth() {
    const context = useContext(AuthContext);
    const [fallbackUser, setFallbackUser] = useState<AuthUser | null>(
        () => getClientSessionCache() ?? null,
    );
    const [fallbackLoading, setFallbackLoading] = useState(
        () => getClientSessionCache() === undefined,
    );

    useEffect(() => {
        if (context) return;

        const unsubscribe = subscribeAuthSession((nextUser) => {
            setFallbackUser(nextUser);
            setFallbackLoading(false);
        });

        if (getClientSessionCache() === undefined) {
            void loadClientSession().then((currentUser) => {
                setFallbackUser(currentUser);
                setFallbackLoading(false);
            });
        }

        return unsubscribe;
    }, [context]);

    const fallbackLogout = useCallback(async () => {
        try {
            await authClient.logout();
        } finally {
            clearAuthSession();
        }
    }, []);

    if (context) {
        return context;
    }

    return {
        user: fallbackUser,
        isAdmin: fallbackUser?.role === 'admin',
        isLoading: fallbackLoading,
        isLoggedIn: !!fallbackUser,
        logout: fallbackLogout,
    };
}
