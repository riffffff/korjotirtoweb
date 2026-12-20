import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    allocatePaymentFifo,
    calculateBillPenalty,
    calculateWaterBill,
} from '../lib/billing';
import { buildPaymentProofPath } from '../lib/storage';

describe('calculateWaterBill', () => {
    it('calculates tier 1 only (<= 40 m3)', () => {
        const result = calculateWaterBill(100, 125, {
            RATE_K1: 1800,
            RATE_K2: 3000,
            K1_LIMIT: 40,
            ADMIN_FEE: 3000,
        });
        assert.equal(result.usage, 25);
        assert.equal(result.usageK1, 25);
        assert.equal(result.usageK2, 0);
        assert.equal(result.totalAmount, 3000 + 25 * 1800);
        assert.equal(result.items.length, 2);
    });

    it('calculates progressive tier 1 + tier 2 (> 40 m3)', () => {
        const result = calculateWaterBill(100, 150, {
            RATE_K1: 1800,
            RATE_K2: 3000,
            K1_LIMIT: 40,
            ADMIN_FEE: 3000,
        });
        assert.equal(result.usage, 50);
        assert.equal(result.usageK1, 40);
        assert.equal(result.usageK2, 10);
        assert.equal(result.totalAmount, 3000 + 40 * 1800 + 10 * 3000);
        assert.equal(result.items.length, 3);
    });
});

describe('calculateBillPenalty (WIB / Asia/Jakarta timezone)', () => {
    it('does not charge penalty at 23:59:59 WIB on the last day of the month', () => {
        // 2026-01-31 23:59:59.000 WIB === 2026-01-31T16:59:59.000Z
        const beforeMidnightWib = new Date('2026-01-31T16:59:59.000Z');
        const penalty = calculateBillPenalty('2026-01', 'UNPAID', null, 5000, beforeMidnightWib);
        assert.equal(penalty, 0);
    });

    it('charges configured penalty at 00:00:01 WIB on the 1st of next month', () => {
        // 2026-02-01 00:00:01.000 WIB === 2026-01-31T17:00:01.000Z
        const afterMidnightWib = new Date('2026-01-31T17:00:01.000Z');
        const penalty = calculateBillPenalty('2026-01', 'UNPAID', null, 7500, afterMidnightWib);
        assert.equal(penalty, 7500);
    });

    it('returns 0 for a PAID bill paid on time even months later', () => {
        const paidOnTime = new Date('2026-01-20T05:00:00.000Z');
        const monthsLater = new Date('2026-12-16T05:00:00.000Z');
        const penalty = calculateBillPenalty('2026-01', 'PAID', paidOnTime, 5000, monthsLater);
        assert.equal(penalty, 0);
    });

    it('respects custom penaltyFee for late PAID bills', () => {
        const paidLate = new Date('2026-02-05T05:00:00.000Z');
        const penalty = calculateBillPenalty('2026-01', 'PAID', paidLate, 10000);
        assert.equal(penalty, 10000);
    });
});

describe('allocatePaymentFifo', () => {
    it('allocates oldest unpaid bills first and computes remaining + change accurately', () => {
        const result = allocatePaymentFifo(
            [
                { id: 'b1', period: '2026-01', totalAmount: 50000, amountPaid: 0, penalty: 5000 },
                { id: 'b2', period: '2026-02', totalAmount: 40000, amountPaid: 10000, penalty: 0 },
            ],
            100000,
        );
        assert.equal(result.allocatedAmount, 85000);
        assert.equal(result.change, 15000);
        assert.equal(result.bills[0].paymentStatus, 'PAID');
        assert.equal(result.bills[0].amountPaid, 55000);
        assert.equal(result.bills[1].paymentStatus, 'PAID');
        assert.equal(result.bills[1].amountPaid, 40000);
    });

    it('marks bill as PARTIAL when payment does not cover full obligation', () => {
        const result = allocatePaymentFifo(
            [{ id: 'b1', period: '2026-01', totalAmount: 50000, amountPaid: 0, penalty: 5000 }],
            30000,
        );
        assert.equal(result.allocatedAmount, 30000);
        assert.equal(result.change, 0);
        assert.equal(result.bills[0].paymentStatus, 'PARTIAL');
        assert.equal(result.bills[0].remaining, 25000);
    });
});

describe('buildPaymentProofPath', () => {
    it('formats customer folder and timestamped filename cleanly', () => {
        const objectPath = buildPaymentProofPath({
            customerNumber: 3,
            customerName: 'Bpk. Arif Riyadi',
            uniqueId: '02061abc-def0-1234',
            extension: 'jpg',
        });
        assert.match(objectPath, /^003-bpk-arif-riyadi\/\d{4}-\d{2}-\d{2}_\d{6}_02061abc\.jpg$/);
    });
});
