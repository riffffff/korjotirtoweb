import prisma from '@/lib/prisma';
import { calculateBillPenalty } from '@/lib/billing';
import { getBillingConfig } from '@/services/server/setting.service';
import type {
    DailyPaymentFrequencyDTO,
    DashboardStatsDTO,
    DelinquentCustomerDTO,
    MonthlyDailyPaymentFrequencyDTO,
    PendingProofsSummaryDTO,
    WaterUsageAnomalyDTO,
    WaterUsageInsightDTO,
} from '@/types';

const MONTH_NAMES = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const JAKARTA_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

function createEmptyDays(): DailyPaymentFrequencyDTO[] {
    return Array.from({ length: 31 }, (_, i) => ({
        day: i + 1,
        count: 0,
        amount: 0,
    }));
}

export async function getDashboardStats(): Promise<DashboardStatsDTO> {
    const [
        billingConfig,
        totalCustomers,
        revenueResult,
        balanceResult,
        periods,
        pendingProofsResult,
        unpaidBills,
        allPayments,
    ] = await Promise.all([
        getBillingConfig(),
        prisma.customer.count({ where: { deletedAt: null } }),
        prisma.payment.aggregate({
            where: { deletedAt: null },
            _sum: { amount: true },
        }),
        prisma.customer.aggregate({
            where: { deletedAt: null },
            _sum: { balance: true },
        }),
        prisma.meterReading.findMany({
            where: { deletedAt: null, bill: { deletedAt: null } },
            select: { period: true },
            distinct: ['period'],
            orderBy: { period: 'desc' },
            take: 12,
        }),
        prisma.paymentProof.aggregate({
            where: { status: 'PENDING' },
            _count: { id: true },
            _sum: { amount: true },
        }),
        prisma.bill.findMany({
            where: {
                deletedAt: null,
                paymentStatus: { not: 'PAID' },
                meterReading: { deletedAt: null, customer: { deletedAt: null } },
            },
            select: {
                remaining: true,
                totalAmount: true,
                amountPaid: true,
                paymentStatus: true,
                paidAt: true,
                meterReading: {
                    select: {
                        period: true,
                        customerId: true,
                        customer: {
                            select: { id: true, name: true, customerNumber: true, phone: true },
                        },
                    },
                },
            },
        }),
        prisma.payment.findMany({
            where: { deletedAt: null, customer: { deletedAt: null } },
            select: { amount: true, createdAt: true },
        }),
    ]);

    const periodList = periods.map((p) => p.period);
    const periodBills = periodList.length > 0
        ? await prisma.bill.findMany({
            where: {
                deletedAt: null,
                meterReading: {
                    period: { in: periodList },
                    deletedAt: null,
                    customer: { deletedAt: null },
                },
            },
            select: {
                paymentStatus: true,
                totalAmount: true,
                amountPaid: true,
                meterReading: { select: { customerId: true, period: true } },
            },
        })
        : [];

    const billsByPeriod = new Map<string, typeof periodBills>();
    for (const bill of periodBills) {
        const p = bill.meterReading.period;
        const list = billsByPeriod.get(p);
        if (list) {
            list.push(bill);
        } else {
            billsByPeriod.set(p, [bill]);
        }
    }

    const periodStats = periodList.map((period) => {
        const bills = billsByPeriod.get(period) ?? [];
        const [year, month] = period.split('-');
        return {
            period,
            periodLabel: `${MONTH_NAMES[Number(month) - 1] ?? month} ${year}`,
            totalBills: bills.length,
            paidCount: bills.filter((bill) => bill.paymentStatus === 'PAID').length,
            payingCustomerCount: new Set(
                bills
                    .filter((bill) => Number(bill.amountPaid) > 0)
                    .map((bill) => bill.meterReading.customerId),
            ).size,
            unpaidCount: bills.filter((bill) => bill.paymentStatus !== 'PAID').length,
            totalAmount: bills.reduce((sum, bill) => sum + Number(bill.totalAmount), 0),
            paidAmount: bills.reduce((sum, bill) => sum + Number(bill.amountPaid), 0),
        };
    });

    // Calculate pending payment proofs summary
    const pendingProofs: PendingProofsSummaryDTO = {
        count: pendingProofsResult._count.id,
        totalAmount: Number(pendingProofsResult._sum.amount ?? 0),
    };

    // Calculate Top Delinquents & Total Outstanding (including penalties from billing settings)
    let totalOutstanding = 0;
    const delinquentMap = new Map<string, DelinquentCustomerDTO>();
    for (const bill of unpaidBills) {
        const cust = bill.meterReading?.customer;
        if (!cust) continue;

        const status = bill.paymentStatus === 'PARTIAL' ? 'PARTIAL' : 'UNPAID';
        const penalty = calculateBillPenalty(
            bill.meterReading.period,
            status,
            bill.paidAt,
            billingConfig.PENALTY_FEE,
        );
        const remaining = Math.max(0, Number(bill.totalAmount) + penalty - Number(bill.amountPaid));
        totalOutstanding += remaining;

        const existing = delinquentMap.get(cust.id);
        if (!existing) {
            delinquentMap.set(cust.id, {
                customerId: cust.id,
                customerNumber: cust.customerNumber,
                name: cust.name,
                phone: cust.phone,
                monthsUnpaid: 1,
                totalUnpaid: remaining,
            });
        } else {
            existing.monthsUnpaid += 1;
            existing.totalUnpaid += remaining;
        }
    }

    const topDelinquents = Array.from(delinquentMap.values())
        .sort((a, b) => {
            if (b.monthsUnpaid !== a.monthsUnpaid) {
                return b.monthsUnpaid - a.monthsUnpaid;
            }
            return b.totalUnpaid - a.totalUnpaid;
        })
        .slice(0, 5);

    // Calculate Water Usage Insights & Anomalies
    let waterUsageInsight: WaterUsageInsightDTO | null = null;
    if (periods.length > 0) {
        const latestPeriod = periods[0].period;
        const prevPeriod = periods[1]?.period ?? null;
        const targetPeriods = [latestPeriod, prevPeriod].filter(Boolean) as string[];

        const meterReadings = await prisma.meterReading.findMany({
            where: {
                deletedAt: null,
                period: { in: targetPeriods },
                customer: { deletedAt: null },
            },
            select: {
                period: true,
                usage: true,
                customerId: true,
                customer: {
                    select: { id: true, name: true, customerNumber: true },
                },
            },
        });

        const currentReadings = meterReadings.filter((m) => m.period === latestPeriod);
        const prevReadingsMap = new Map<string, number>();
        for (const m of meterReadings) {
            if (m.period === prevPeriod) {
                prevReadingsMap.set(m.customerId, m.usage);
            }
        }

        const totalUsage = currentReadings.reduce((sum, r) => sum + r.usage, 0);
        const prevTotalUsage = prevPeriod
            ? meterReadings.filter((m) => m.period === prevPeriod).reduce((sum, r) => sum + r.usage, 0)
            : null;

        let usageChangePercent: number | null = null;
        if (prevTotalUsage !== null && prevTotalUsage > 0) {
            usageChangePercent = Math.round(((totalUsage - prevTotalUsage) / prevTotalUsage) * 100);
        }

        const averageUsage = currentReadings.length > 0
            ? Math.round((totalUsage / currentReadings.length) * 10) / 10
            : 0;

        let highestUser: WaterUsageInsightDTO['highestUser'] = null;
        if (currentReadings.length > 0) {
            const sorted = [...currentReadings].sort((a, b) => b.usage - a.usage);
            const top = sorted[0];
            if (top) {
                highestUser = {
                    customerId: top.customerId,
                    customerNumber: top.customer.customerNumber,
                    name: top.customer.name,
                    usage: top.usage,
                };
            }
        }

        const anomalies: WaterUsageAnomalyDTO[] = [];
        for (const r of currentReadings) {
            const prevUsage = prevReadingsMap.get(r.customerId) ?? null;
            if (prevUsage !== null && prevUsage > 0 && r.usage >= 2 * prevUsage && r.usage > 20) {
                const percentChange = Math.round(((r.usage - prevUsage) / prevUsage) * 100);
                anomalies.push({
                    customerId: r.customerId,
                    customerNumber: r.customer.customerNumber,
                    name: r.customer.name,
                    type: 'SPIKE',
                    currentUsage: r.usage,
                    previousUsage: prevUsage,
                    percentChange,
                });
            } else if (r.usage === 0) {
                anomalies.push({
                    customerId: r.customerId,
                    customerNumber: r.customer.customerNumber,
                    name: r.customer.name,
                    type: 'ZERO_USAGE',
                    currentUsage: 0,
                    previousUsage: prevUsage,
                    percentChange: prevUsage !== null && prevUsage > 0 ? -100 : null,
                });
            }
        }

        const [year, month] = latestPeriod.split('-');
        const periodLabel = `${MONTH_NAMES[Number(month) - 1] ?? month} ${year}`;

        waterUsageInsight = {
            period: latestPeriod,
            periodLabel,
            totalUsage,
            previousPeriodTotalUsage: prevTotalUsage,
            usageChangePercent,
            averageUsage,
            highestUser,
            anomalies,
        };
    }

    const allDays = createEmptyDays();
    const byMonthMap = new Map<string, DailyPaymentFrequencyDTO[]>();
    for (const payment of allPayments) {
        const jakartaDate = JAKARTA_DATE_FORMATTER.format(payment.createdAt); // YYYY-MM-DD
        const [yearStr, monthStr, dayStr] = jakartaDate.split('-');
        const dayIndex = Number(dayStr) - 1;
        if (dayIndex < 0 || dayIndex >= 31) continue;

        const amount = Number(payment.amount);
        allDays[dayIndex].count += 1;
        allDays[dayIndex].amount += amount;

        const monthKey = `${yearStr}-${monthStr}`;
        let monthDays = byMonthMap.get(monthKey);
        if (!monthDays) {
            monthDays = createEmptyDays();
            byMonthMap.set(monthKey, monthDays);
        }
        monthDays[dayIndex].count += 1;
        monthDays[dayIndex].amount += amount;
    }

    const byMonth: MonthlyDailyPaymentFrequencyDTO[] = Array.from(byMonthMap.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([monthKey, days]) => {
            const [year, month] = monthKey.split('-');
            return {
                month: monthKey,
                monthLabel: `${MONTH_NAMES[Number(month) - 1] ?? month} ${year}`,
                days,
            };
        });

    return {
        totalCustomers,
        totalRevenue: Number(revenueResult._sum.amount ?? 0),
        totalOutstanding,
        totalCustomerBalance: Number(balanceResult._sum.balance ?? 0),
        periods: periodStats,
        pendingProofs,
        topDelinquents,
        waterUsageInsight,
        dailyPaymentFrequency: {
            all: allDays,
            byMonth,
        },
    };
}
