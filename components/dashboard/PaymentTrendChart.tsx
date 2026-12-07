'use client';

import { formatCurrency } from '@/lib/formatCurrency';
import type { DailyPaymentFrequencyDTO, MonthlyDailyPaymentFrequencyDTO } from '@/types';
import { useMemo, useState } from 'react';

interface PaymentTrendChartProps {
    dailyFrequency?: {
        all: DailyPaymentFrequencyDTO[];
        byMonth: MonthlyDailyPaymentFrequencyDTO[];
    };
}

export default function PaymentTrendChart({ dailyFrequency }: PaymentTrendChartProps) {
    const [selectedMonth, setSelectedMonth] = useState<string>('all');
    const [activeDay, setActiveDay] = useState<number | null>(null);

    const days = useMemo<DailyPaymentFrequencyDTO[]>(() => {
        if (!dailyFrequency) return [];
        if (selectedMonth === 'all') return dailyFrequency.all;
        return dailyFrequency.byMonth.find((m) => m.month === selectedMonth)?.days ?? dailyFrequency.all;
    }, [dailyFrequency, selectedMonth]);

    const totalPayments = useMemo(() => days.reduce((sum, d) => sum + d.count, 0), [days]);

    const peakDay = useMemo(() => {
        if (totalPayments === 0) return null;
        return days.reduce((best, current) => (current.count > best.count ? current : best), days[0]);
    }, [days, totalPayments]);

    const inspectedPoint = useMemo(() => {
        if (activeDay !== null) {
            return days.find((d) => d.day === activeDay) ?? null;
        }
        return peakDay;
    }, [activeDay, days, peakDay]);

    const width = 1200;
    const height = 250;
    const padding = { top: 24, right: 24, bottom: 44, left: 44 };
    const maxValue = Math.max(...days.map((d) => d.count), 1);
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;

    const points = days.map((item, index) => {
        const x = days.length <= 1
            ? padding.left + plotWidth / 2
            : padding.left + (index / (days.length - 1)) * plotWidth;
        const y = padding.top + plotHeight - (item.count / maxValue) * plotHeight;
        return { item, x, y };
    });

    const linePoints = points.map(({ x, y }) => `${x},${y}`).join(' ');
    const areaPoints = points.length > 0
        ? `${padding.left},${padding.top + plotHeight} ${linePoints} ${padding.left + plotWidth},${padding.top + plotHeight}`
        : '';

    return (
        <section className="rounded-2xl md:rounded-3xl bg-white shadow-sm border border-slate-200 p-3 md:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3 md:mb-4">
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base md:text-lg font-bold text-slate-800">Frekuensi Pembayaran per Tanggal</h2>
                    {inspectedPoint && totalPayments > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 text-xs font-medium text-sky-700">
                            {activeDay !== null ? `Tanggal ${inspectedPoint.day}:` : `Paling ramai Tgl ${inspectedPoint.day}:`}{' '}
                            <strong>{inspectedPoint.count}x</strong>
                            <span className="text-sky-600">({formatCurrency(inspectedPoint.amount)})</span>
                        </span>
                    )}
                </div>
                <select
                    value={selectedMonth}
                    onChange={(event) => {
                        setSelectedMonth(event.target.value);
                        setActiveDay(null);
                    }}
                    className="w-full sm:w-auto min-h-10 px-3 py-2 bg-neutral-100 border-0 rounded-lg text-xs font-medium text-neutral-700 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    aria-label="Filter bulan frekuensi pembayaran"
                >
                    <option value="all">Semua bulan (tanggal 1–31)</option>
                    {dailyFrequency?.byMonth.map((m) => (
                        <option key={m.month} value={m.month}>{m.monthLabel}</option>
                    ))}
                </select>
            </div>

            {totalPayments === 0 ? (
                <div className="h-48 flex items-center justify-center text-sm text-slate-400">
                    Belum ada data pembayaran pada periode ini.
                </div>
            ) : (
                <div className="w-full" onMouseLeave={() => setActiveDay(null)}>
                    <svg
                        viewBox={`0 0 ${width} ${height}`}
                        className="w-full h-48 sm:h-64 md:h-72 select-none"
                        role="img"
                        aria-label="Grafik frekuensi pembayaran pelanggan per tanggal 1 sampai 31"
                    >
                        <defs>
                            <linearGradient id="payment-trend-fill" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0%" stopColor="#29b6f6" stopOpacity="0.32" />
                                <stop offset="100%" stopColor="#e6f7ff" stopOpacity="0.04" />
                            </linearGradient>
                        </defs>

                        {[0, 0.5, 1].map((ratio) => {
                            const y = padding.top + plotHeight * ratio;
                            const value = Math.round(maxValue * (1 - ratio));
                            return (
                                <g key={ratio}>
                                    <line
                                        x1={padding.left}
                                        x2={width - padding.right}
                                        y1={y}
                                        y2={y}
                                        stroke="#e2e8f0"
                                        strokeDasharray="4 4"
                                    />
                                    <text x={padding.left - 10} y={y + 4} textAnchor="end" className="fill-slate-400 text-[12px]">
                                        {value}
                                    </text>
                                </g>
                            );
                        })}

                        <polygon points={areaPoints} fill="url(#payment-trend-fill)" />
                        <polyline
                            points={linePoints}
                            fill="none"
                            stroke="#0288d1"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />

                        {points.map(({ item, x, y }) => {
                            const isActive = activeDay === item.day;
                            const isPeak = peakDay?.day === item.day && item.count > 0;
                            const showLabel = item.day === 1 || item.day === 31 || item.day % 2 === 1;
                            const hitWidth = plotWidth / 31;

                            return (
                                <g
                                    key={item.day}
                                    className="cursor-pointer"
                                    onMouseEnter={() => setActiveDay(item.day)}
                                    onClick={() => setActiveDay((prev) => (prev === item.day ? null : item.day))}
                                >
                                    <title>{`Tanggal ${item.day}: ${item.count} pembayaran (${formatCurrency(item.amount)})`}</title>

                                    {isActive && (
                                        <line
                                            x1={x}
                                            x2={x}
                                            y1={padding.top}
                                            y2={padding.top + plotHeight}
                                            stroke="#0288d1"
                                            strokeWidth="1.5"
                                            strokeDasharray="3 3"
                                            opacity="0.6"
                                        />
                                    )}

                                    {/* Invisible wider hit target for easy hover/tap */}
                                    <rect
                                        x={x - hitWidth / 2}
                                        y={padding.top}
                                        width={hitWidth}
                                        height={plotHeight + 24}
                                        fill="transparent"
                                    />

                                    <circle
                                        cx={x}
                                        cy={y}
                                        r={isActive ? 6.5 : isPeak ? 5.5 : item.count > 0 ? 4 : 2.5}
                                        fill={isActive || isPeak ? '#0288d1' : 'white'}
                                        stroke="#0288d1"
                                        strokeWidth={isActive ? 3 : 2.5}
                                    />

                                    {showLabel && (
                                        <text
                                            x={x}
                                            y={height - 14}
                                            textAnchor="middle"
                                            className={`text-[12px] ${isActive || isPeak ? 'fill-sky-700 font-bold' : 'fill-slate-500'}`}
                                        >
                                            {item.day}
                                        </text>
                                    )}
                                </g>
                            );
                        })}
                    </svg>
                </div>
            )}
        </section>
    );
}
