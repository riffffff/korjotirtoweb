'use client';

import { useMemo, useState } from 'react';
import { formatCurrency } from '@/lib/formatCurrency';
import MonthYearPicker from '@/components/ui/MonthYearPicker';
import type { DailyPaymentFrequencyDTO, MonthlyDailyPaymentFrequencyDTO } from '@/types';

interface PaymentTrendChartProps {
    dailyFrequency?: {
        all: DailyPaymentFrequencyDTO[];
        byMonth: MonthlyDailyPaymentFrequencyDTO[];
    };
}

const AXIS_TICKS = new Set([1, 5, 10, 15, 20, 25, 31]);

export default function PaymentTrendChart({ dailyFrequency }: PaymentTrendChartProps) {
    const [selectedMonth, setSelectedMonth] = useState<string>('all');
    const [hoveredDay, setHoveredDay] = useState<number | null>(null);
    const [pinnedDay, setPinnedDay] = useState<number | null>(null);

    const byMonthList = useMemo(() => dailyFrequency?.byMonth ?? [], [dailyFrequency]);

    const monthOptions = useMemo(
        () => byMonthList.map((m) => ({ value: m.month, label: m.monthLabel })),
        [byMonthList]
    );

    const days = useMemo<DailyPaymentFrequencyDTO[]>(() => {
        if (!dailyFrequency) return [];
        if (selectedMonth === 'all') return dailyFrequency.all;
        return byMonthList.find((m) => m.month === selectedMonth)?.days ?? dailyFrequency.all;
    }, [dailyFrequency, selectedMonth, byMonthList]);

    const totalPayments = useMemo(() => days.reduce((sum, d) => sum + d.count, 0), [days]);

    const peakDay = useMemo(() => {
        if (totalPayments === 0 || days.length === 0) return null;
        return days.reduce((best, current) => (current.count > best.count ? current : best), days[0]);
    }, [days, totalPayments]);

    const activeDay = hoveredDay ?? pinnedDay;

    const inspectedPoint = useMemo(() => {
        if (activeDay !== null) {
            return days.find((d) => d.day === activeDay) ?? null;
        }
        return peakDay;
    }, [activeDay, days, peakDay]);

    const maxValue = useMemo(() => {
        const rawMax = Math.max(...days.map((d) => d.count), 1);
        return rawMax > 1 && rawMax % 2 !== 0 ? rawMax + 1 : rawMax;
    }, [days]);

    const midValue = Math.round(maxValue / 2);

    const handleSelectPeriod = (value: string) => {
        setSelectedMonth(value);
        setHoveredDay(null);
        setPinnedDay(null);
    };

    return (
        <section className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5">
            {/* Header: Title + Compact Month-Year Picker */}
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-neutral-800 leading-snug">
                        Frekuensi Pembayaran
                    </h2>
                    <p className="text-xs text-neutral-400 mt-0.5">
                        Distribusi per tanggal 1–31
                    </p>
                </div>

                <MonthYearPicker
                    value={selectedMonth}
                    options={monthOptions}
                    onChange={handleSelectPeriod}
                    allowAll
                    allLabel="Semua bulan"
                    ariaLabel="Filter bulan frekuensi pembayaran"
                    popoverAlign="right"
                />
            </div>

            {totalPayments === 0 ? (
                <div className="h-36 flex items-center justify-center text-xs text-neutral-400 mt-3 border-t border-neutral-100">
                    Belum ada data pembayaran pada periode ini.
                </div>
            ) : (
                <>
                    {/* Clean Typographic Metric Strip */}
                    {inspectedPoint && (
                        <div className="mt-3.5 pt-3 border-t border-neutral-100 flex items-end justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-[11px] font-medium text-neutral-400">
                                    {activeDay !== null
                                        ? `Tanggal ${inspectedPoint.day}`
                                        : `Paling ramai · Tgl ${inspectedPoint.day}`}
                                </p>
                                <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
                                    <span className="text-lg sm:text-xl font-bold text-neutral-900 tabular-nums leading-none">
                                        {inspectedPoint.count}x
                                    </span>
                                    <span className="text-xs font-medium text-neutral-500 tabular-nums">
                                        · {formatCurrency(inspectedPoint.amount)}
                                    </span>
                                </div>
                            </div>

                            <div className="text-right shrink-0">
                                {pinnedDay !== null ? (
                                    <button
                                        type="button"
                                        onClick={() => setPinnedDay(null)}
                                        className="text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                                    >
                                        Reset
                                    </button>
                                ) : (
                                    <>
                                        <p className="text-[11px] text-neutral-400">Total</p>
                                        <p className="text-xs font-semibold text-neutral-700 tabular-nums">
                                            {totalPayments} transaksi
                                        </p>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Bar Chart */}
                    <div
                        className="mt-4 select-none"
                        onMouseLeave={() => setHoveredDay(null)}
                    >
                        <div className="flex items-stretch gap-2">
                            {/* Y-Axis */}
                            <div className="flex flex-col justify-between text-right text-[10px] sm:text-[11px] text-neutral-400 tabular-nums w-6 sm:w-8 shrink-0 py-0.5 leading-none">
                                <span>{maxValue}</span>
                                <span>{midValue}</span>
                                <span>0</span>
                            </div>

                            {/* Plot Area */}
                            <div className="relative flex-1 h-36 sm:h-44">
                                {/* Horizontal Gridlines */}
                                <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                                    <div className="border-t border-dashed border-neutral-200/70" />
                                    <div className="border-t border-dashed border-neutral-200/70" />
                                    <div className="border-t border-neutral-200" />
                                </div>

                                {/* Bars */}
                                <div
                                    className="relative z-10 h-full flex items-end gap-0.5 sm:gap-1"
                                    role="img"
                                    aria-label="Grafik frekuensi pembayaran per tanggal 1 sampai 31"
                                >
                                    {days.map((item) => {
                                        const isSelected = activeDay === item.day;
                                        const isPeak = peakDay?.day === item.day && item.count > 0;
                                        const isDimmed = activeDay !== null && !isSelected;
                                        const heightPercent =
                                            item.count > 0 ? Math.max((item.count / maxValue) * 100, 4) : 0;

                                        return (
                                            <button
                                                key={item.day}
                                                type="button"
                                                onMouseEnter={() => setHoveredDay(item.day)}
                                                onClick={() =>
                                                    setPinnedDay((prev) => (prev === item.day ? null : item.day))
                                                }
                                                title={`Tanggal ${item.day}: ${item.count} transaksi (${formatCurrency(item.amount)})`}
                                                aria-label={`Tanggal ${item.day}, ${item.count} transaksi, ${formatCurrency(item.amount)}`}
                                                className="group flex-1 h-full flex items-end focus:outline-none cursor-pointer"
                                            >
                                                <span
                                                    style={{
                                                        height: item.count > 0 ? `${heightPercent}%` : '2px',
                                                    }}
                                                    className={`w-full rounded-t-xs transition-all duration-150 ${
                                                        item.count === 0
                                                            ? 'bg-neutral-200/60'
                                                            : isSelected
                                                                ? 'bg-blue-600'
                                                                : isPeak
                                                                    ? 'bg-blue-500'
                                                                    : 'bg-sky-300/85 group-hover:bg-blue-500'
                                                    } ${isDimmed ? 'opacity-35' : 'opacity-100'}`}
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* X-Axis Date Ticks */}
                        <div className="flex gap-2 mt-1.5">
                            <div className="w-6 sm:w-8 shrink-0" />
                            <div className="flex-1 flex gap-0.5 sm:gap-1">
                                {days.map((item) => {
                                    const isSelected = activeDay === item.day;
                                    const showTick = AXIS_TICKS.has(item.day);

                                    return (
                                        <div
                                            key={item.day}
                                            className="flex-1 text-center text-[10px] sm:text-[11px] tabular-nums leading-none"
                                        >
                                            {showTick ? (
                                                <span
                                                    className={
                                                        isSelected
                                                            ? 'text-blue-600 font-semibold'
                                                            : 'text-neutral-400'
                                                    }
                                                >
                                                    {item.day}
                                                </span>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </section>
    );
}
