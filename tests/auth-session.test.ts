import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSessionToken, getSessionUserFromToken } from '../lib/auth';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../hooks/useAuth';
import LoadingState from '../components/state/LoadingState';

const TEST_SECRET = 'test-auth-secret-with-at-least-32-characters';

function AdminListSkeletonProbe() {
    const { isAdmin, isLoading } = useAuth();
    return React.createElement(
        'div',
        { 'data-is-admin': String(isAdmin), 'data-is-loading': String(isLoading) },
        React.createElement(LoadingState, { count: 2, isAdmin }),
    );
}

describe('getSessionUserFromToken', () => {
    it('returns admin user payload for a valid signed session token', () => {
        const previousSecret = process.env.AUTH_SECRET;
        process.env.AUTH_SECRET = TEST_SECRET;
        try {
            const token = createSessionToken({
                sub: 'admin-1',
                username: 'admin@korjotirto.id',
                role: 'admin',
            });
            const user = getSessionUserFromToken(token);
            assert.deepEqual(user, {
                username: 'admin@korjotirto.id',
                role: 'admin',
            });
        } finally {
            if (previousSecret === undefined) {
                delete process.env.AUTH_SECRET;
            } else {
                process.env.AUTH_SECRET = previousSecret;
            }
        }
    });

    it('returns null for missing or malformed tokens without throwing', () => {
        assert.equal(getSessionUserFromToken(undefined), null);
        assert.equal(getSessionUserFromToken(''), null);
        assert.equal(getSessionUserFromToken('invalid.token'), null);
    });
});

describe('AuthProvider SSR initial state', () => {
    it('renders single-column admin skeleton on initial SSR render when admin session exists', () => {
        const html = renderToStaticMarkup(
            React.createElement(
                AuthProvider,
                { initialUser: { username: 'admin', role: 'admin' } },
                React.createElement(AdminListSkeletonProbe),
            ),
        );

        assert.match(html, /data-is-admin="true"/);
        assert.match(html, /data-is-loading="false"/);
        assert.match(html, /class="space-y-3"/);
        assert.doesNotMatch(html, /md:grid-cols-2/);
    });

    it('renders two-column guest skeleton on initial SSR render when no session exists', () => {
        const html = renderToStaticMarkup(
            React.createElement(
                AuthProvider,
                { initialUser: null },
                React.createElement(AdminListSkeletonProbe),
            ),
        );

        assert.match(html, /data-is-admin="false"/);
        assert.match(html, /data-is-loading="false"/);
        assert.match(html, /md:grid-cols-2/);
    });
});
