import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';
import { PATCH as payPatch } from '../app/api/customers/[id]/pay/route';
import { GET as paymentProofsGet } from '../app/api/payment-proofs/route';
import robots from '../app/robots';
import PaymentSection from '../components/customer/PaymentSection';
import { authCookie, createSessionToken } from '../lib/auth';

const TEST_SECRET = 'test-auth-secret-with-at-least-32-characters';

function withAuthSecret<T>(fn: () => T): T {
    const previous = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = TEST_SECRET;
    try {
        return fn();
    } finally {
        if (previous === undefined) {
            delete process.env.AUTH_SECRET;
        } else {
            process.env.AUTH_SECRET = previous;
        }
    }
}

async function withAuthSecretAsync<T>(fn: () => Promise<T>): Promise<T> {
    const previous = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = TEST_SECRET;
    try {
        return await fn();
    } finally {
        if (previous === undefined) {
            delete process.env.AUTH_SECRET;
        } else {
            process.env.AUTH_SECRET = previous;
        }
    }
}

describe('proxy (migrated from middleware)', () => {
    it('redirects unauthenticated /admin/dashboard requests to /login', async () => {
        await withAuthSecretAsync(async () => {
            const req = new NextRequest('http://localhost:3000/admin/dashboard');
            const res = await proxy(req);
            assert.equal(res.status, 307);
            assert.equal(
                res.headers.get('location'),
                'http://localhost:3000/login?redirect=%2Fadmin%2Fdashboard',
            );
        });
    });

    it('allows authenticated admin session cookie on /admin/dashboard', async () => {
        await withAuthSecretAsync(async () => {
            const token = createSessionToken({
                sub: 'admin-1',
                username: 'admin@korjotirto.my.id',
                role: 'admin',
            });
            const req = new NextRequest('http://localhost:3000/admin/dashboard', {
                headers: { cookie: `${authCookie.name}=${token}` },
            });
            const res = await proxy(req);
            assert.equal(res.status, 200);
            assert.equal(res.headers.get('location'), null);
        });
    });

    it('permanently redirects /customers/:id to /customerNumber/:id', async () => {
        const req = new NextRequest('http://localhost:3000/customers/12');
        const res = await proxy(req);
        assert.equal(res.status, 308);
        assert.equal(res.headers.get('location'), 'http://localhost:3000/customerNumber/12');
    });
});

describe('PATCH /api/customers/[id]/pay validation', () => {
    const createAuthorizedRequest = (body: object) => {
        const token = withAuthSecret(() =>
            createSessionToken({
                sub: 'admin-1',
                username: 'admin@korjotirto.my.id',
                role: 'admin',
            }),
        );
        return new NextRequest('http://localhost:3000/api/customers/invalid-non-numeric-id/pay', {
            method: 'PATCH',
            headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(body),
        });
    };

    it('rejects zero cash and zero deposit with 400', async () => {
        await withAuthSecretAsync(async () => {
            const res = await payPatch(
                createAuthorizedRequest({ amount: 0, balanceUsed: 0 }),
                { params: Promise.resolve({ id: 'invalid-non-numeric-id' }) },
            );
            assert.equal(res.status, 400);
        });
    });

    it('rejects negative cash amount with 400', async () => {
        await withAuthSecretAsync(async () => {
            const res = await payPatch(
                createAuthorizedRequest({ amount: -1000, balanceUsed: 5000 }),
                { params: Promise.resolve({ id: 'invalid-non-numeric-id' }) },
            );
            assert.equal(res.status, 400);
        });
    });

    it('accepts full-deposit payment (amount=0, balanceUsed>0) past 400 validation', async () => {
        await withAuthSecretAsync(async () => {
            const res = await payPatch(
                createAuthorizedRequest({ amount: 0, balanceUsed: 25000 }),
                { params: Promise.resolve({ id: 'invalid-non-numeric-id' }) },
            );
            assert.equal(res.status, 404);
        });
    });
});

describe('GET /api/payment-proofs UUID validation', () => {
    it('rejects malformed customerId with 400 without hitting the database', async () => {
        const req = new NextRequest('http://localhost:3000/api/payment-proofs?customerId=not-a-uuid');
        const res = await paymentProofsGet(req);
        assert.equal(res.status, 400);
    });
});

describe('robots.ts', () => {
    it('disallows all crawlers', () => {
        assert.deepEqual(robots(), {
            rules: {
                userAgent: '*',
                disallow: '/',
            },
        });
    });
});

describe('PaymentSection', () => {
    it('renders without any password input', () => {
        const html = renderToStaticMarkup(
            React.createElement(PaymentSection, {
                totalAmount: 50000,
                customerBalance: 10000,
            }),
        );
        assert.doesNotMatch(html, /type="password"/i);
    });
});
