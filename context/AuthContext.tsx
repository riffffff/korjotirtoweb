'use client';

import {
    createContext,
    useCallback,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';
import { authClient } from '@/services/client/auth.client';

export interface AuthUser {
    username: string;
    role: string;
}

export interface AuthContextValue {
    user: AuthUser | null;
    isAdmin: boolean;
    isLoading: boolean;
    isLoggedIn: boolean;
    logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

let sessionCache: AuthUser | null | undefined;
let sessionRequest: Promise<AuthUser | null> | null = null;
const sessionListeners = new Set<(user: AuthUser | null) => void>();

function publishSession(user: AuthUser | null) {
    sessionCache = user;
    sessionListeners.forEach((listener) => listener(user));
}

export function setAuthSession(user: Pick<AuthUser, 'username' | 'role'>) {
    publishSession({ username: user.username, role: user.role });
}

export function clearAuthSession() {
    sessionRequest = null;
    publishSession(null);
}

export function invalidateAuthSession() {
    sessionCache = undefined;
    sessionRequest = null;
}

export function getClientSessionCache(): AuthUser | null | undefined {
    return sessionCache;
}

export function subscribeAuthSession(listener: (user: AuthUser | null) => void): () => void {
    sessionListeners.add(listener);
    return () => {
        sessionListeners.delete(listener);
    };
}

export function loadClientSession(): Promise<AuthUser | null> {
    if (sessionCache !== undefined) return Promise.resolve(sessionCache);
    if (!sessionRequest) {
        sessionRequest = authClient
            .getSession()
            .then((session) => {
                const user: AuthUser | null =
                    session && session.authenticated !== false && session.username && session.role
                        ? { username: session.username, role: session.role }
                        : null;
                publishSession(user);
                return user;
            })
            .catch(() => {
                publishSession(null);
                return null;
            })
            .finally(() => {
                sessionRequest = null;
            });
    }
    return sessionRequest;
}

interface AuthProviderProps {
    initialUser: AuthUser | null;
    children?: ReactNode;
}

export function AuthProvider({ initialUser, children }: AuthProviderProps) {
    const initialKey = initialUser ? `${initialUser.role}:${initialUser.username}` : '';
    const [prevInitialKey, setPrevInitialKey] = useState(initialKey);
    const [user, setUser] = useState<AuthUser | null>(initialUser);

    if (initialKey !== prevInitialKey) {
        setPrevInitialKey(initialKey);
        setUser(initialUser);
    }

    useEffect(() => {
        return subscribeAuthSession(setUser);
    }, []);

    const logout = useCallback(async () => {
        try {
            await authClient.logout();
        } finally {
            clearAuthSession();
        }
    }, []);

    const value = useMemo<AuthContextValue>(
        () => ({
            user,
            isAdmin: user?.role === 'admin',
            isLoading: false,
            isLoggedIn: !!user,
            logout,
        }),
        [user, logout],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
