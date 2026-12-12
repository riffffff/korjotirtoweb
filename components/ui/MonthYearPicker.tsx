'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export interface MonthYearOption {
    value: string; // YYYY-MM
    label: string;
}

interface MonthYearPickerProps {
    value: string;
    options?: MonthYearOption[];
    onChange: (value: string) => void;
    allowAll?: boolean;
    allLabel?: string;
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    fullWidth?: boolean;
    fullWidthMobile?: boolean;
    size?: 'sm' | 'md';
    popoverAlign?: 'right' | 'left' | 'left-mobile-right-md';
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const FULL_MONTHS = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const MIN_FREE_YEAR = 2020;
const MAX_FREE_YEAR = 2035;

function formatPeriodValue(period: string): string {
    const match = /^(\d{4})-(\d{2})$/.exec(period.trim());
    if (!match) return period;
    const year = match[1];
    const monthIndex = Number(match[2]) - 1;
    return `${FULL_MONTHS[monthIndex] ?? match[2]} ${year}`;
}

export default function MonthYearPicker({
    value,
    options,
    onChange,
    allowAll = false,
    allLabel = 'Semua bulan',
    placeholder = 'Pilih periode',
    ariaLabel = 'Pilih periode bulan',
    disabled = false,
    fullWidth = false,
    fullWidthMobile = false,
    size = 'sm',
    popoverAlign = 'right',
}: MonthYearPickerProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [viewedYear, setViewedYear] = useState<number | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const isConstrained = options !== undefined;

    const optionMap = useMemo(() => {
        const map = new Map<string, MonthYearOption>();
        for (const opt of options ?? []) {
            map.set(opt.value, opt);
        }
        return map;
    }, [options]);

    const availableYears = useMemo(() => {
        if (!isConstrained) return [];
        const years = new Set<number>();
        for (const opt of options ?? []) {
            const year = Number(opt.value.split('-')[0]);
            if (!Number.isNaN(year)) years.add(year);
        }
        return Array.from(years).sort((a, b) => a - b);
    }, [isConstrained, options]);

    const activeYear = useMemo(() => {
        if (isConstrained) {
            if (viewedYear !== null && availableYears.includes(viewedYear)) return viewedYear;
            if (value && value !== 'all') {
                const selectedYear = Number(value.split('-')[0]);
                if (availableYears.includes(selectedYear)) return selectedYear;
            }
            return availableYears[availableYears.length - 1] ?? new Date().getFullYear();
        }
        if (viewedYear !== null) return Math.min(MAX_FREE_YEAR, Math.max(MIN_FREE_YEAR, viewedYear));
        if (value && value !== 'all') {
            const selectedYear = Number(value.split('-')[0]);
            if (!Number.isNaN(selectedYear)) {
                return Math.min(MAX_FREE_YEAR, Math.max(MIN_FREE_YEAR, selectedYear));
            }
        }
        return new Date().getFullYear();
    }, [isConstrained, viewedYear, availableYears, value]);

    const currentYearIndex = availableYears.indexOf(activeYear);
    const hasPrevYear = isConstrained ? currentYearIndex > 0 : activeYear > MIN_FREE_YEAR;
    const hasNextYear = isConstrained
        ? currentYearIndex >= 0 && currentYearIndex < availableYears.length - 1
        : activeYear < MAX_FREE_YEAR;

    useEffect(() => {
        if (disabled) {
            setIsOpen(false);
        }
    }, [disabled]);

    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    const selectedLabel = useMemo(() => {
        if (allowAll && value === 'all') return allLabel;
        if (!value) return placeholder;
        return optionMap.get(value)?.label ?? formatPeriodValue(value);
    }, [allowAll, allLabel, optionMap, placeholder, value]);

    const handleToggle = () => {
        if (disabled) return;
        setIsOpen((prev) => {
            const next = !prev;
            if (next) {
                if (value && value !== 'all') {
                    const y = Number(value.split('-')[0]);
                    if (!Number.isNaN(y)) setViewedYear(y);
                } else if (isConstrained && availableYears.length > 0) {
                    setViewedYear(availableYears[availableYears.length - 1]);
                } else {
                    setViewedYear(new Date().getFullYear());
                }
            }
            return next;
        });
    };

    const handleSelect = (nextValue: string) => {
        onChange(nextValue);
        setIsOpen(false);
    };

    const alignClass =
        popoverAlign === 'left'
            ? 'left-0'
            : popoverAlign === 'left-mobile-right-md'
                ? 'left-0 md:left-auto md:right-0'
                : 'right-0';

    const wrapperWidthClass = fullWidth
        ? 'w-full'
        : fullWidthMobile
            ? 'w-full md:w-auto'
            : 'shrink-0';

    const buttonWidthClass = fullWidth
        ? 'w-full justify-between'
        : fullWidthMobile
            ? 'w-full md:w-auto justify-between'
            : '';

    const buttonSizeClass =
        size === 'md'
            ? 'rounded-xl px-4 py-2.5 text-sm font-semibold'
            : 'rounded-lg px-2.5 py-1.5 text-xs font-medium';

    const iconSizeClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
    const showCalendarGrid = !isConstrained || availableYears.length > 0;

    return (
        <div ref={containerRef} className={`relative ${wrapperWidthClass}`}>
            <button
                type="button"
                disabled={disabled}
                onClick={handleToggle}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-label={ariaLabel}
                className={`inline-flex items-center gap-2 border transition-colors ${buttonWidthClass} ${buttonSizeClass} ${
                    disabled
                        ? 'opacity-60 cursor-not-allowed bg-neutral-50 border-neutral-200 text-neutral-500'
                        : isOpen
                            ? 'bg-white border-blue-500 ring-2 ring-blue-500/20 text-neutral-900 cursor-pointer'
                            : 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-800 cursor-pointer'
                }`}
            >
                <span className="inline-flex items-center gap-2 min-w-0">
                    <Calendar className={`${iconSizeClass} text-neutral-400 shrink-0`} />
                    <span className="truncate whitespace-nowrap">{selectedLabel}</span>
                </span>
                <ChevronDown
                    className={`${iconSizeClass} text-neutral-400 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {isOpen && (
                <div
                    role="dialog"
                    aria-label={ariaLabel}
                    className={`absolute ${alignClass} top-full mt-1.5 z-30 w-64 rounded-xl bg-white border border-neutral-200 shadow-lg p-3 animate-fade-in`}
                >
                    {allowAll && (
                        <>
                            <button
                                type="button"
                                onClick={() => handleSelect('all')}
                                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                                    value === 'all'
                                        ? 'bg-blue-50 text-blue-700 font-semibold'
                                        : 'text-neutral-700 hover:bg-neutral-100 font-medium'
                                }`}
                            >
                                <span>{allLabel}</span>
                                {value === 'all' && <Check className="w-3.5 h-3.5 text-blue-600" />}
                            </button>
                            {showCalendarGrid && <div className="my-2.5 border-t border-neutral-100" />}
                        </>
                    )}

                    {showCalendarGrid ? (
                        <>
                            {/* Year Navigation */}
                            <div className="flex items-center justify-between mb-2 px-0.5">
                                <button
                                    type="button"
                                    disabled={!hasPrevYear}
                                    onClick={() =>
                                        hasPrevYear &&
                                        setViewedYear(
                                            isConstrained ? availableYears[currentYearIndex - 1] : activeYear - 1,
                                        )
                                    }
                                    aria-label="Tahun sebelumnya"
                                    className="p-1 rounded-md text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <span className="text-xs font-bold text-neutral-800 tabular-nums">
                                    {activeYear}
                                </span>
                                <button
                                    type="button"
                                    disabled={!hasNextYear}
                                    onClick={() =>
                                        hasNextYear &&
                                        setViewedYear(
                                            isConstrained ? availableYears[currentYearIndex + 1] : activeYear + 1,
                                        )
                                    }
                                    aria-label="Tahun berikutnya"
                                    className="p-1 rounded-md text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>

                            {/* 3x4 Month Grid */}
                            <div className="grid grid-cols-3 gap-1">
                                {SHORT_MONTHS.map((label, index) => {
                                    const monthKey = `${activeYear}-${String(index + 1).padStart(2, '0')}`;
                                    const isAvailable = !isConstrained || optionMap.has(monthKey);
                                    const isSelected = value === monthKey;

                                    return (
                                        <button
                                            key={monthKey}
                                            type="button"
                                            disabled={!isAvailable}
                                            onClick={() => handleSelect(monthKey)}
                                            className={`py-1.5 rounded-lg text-xs transition-colors ${
                                                isSelected
                                                    ? 'bg-blue-600 text-white font-semibold'
                                                    : isAvailable
                                                        ? 'text-neutral-700 hover:bg-neutral-100 font-medium cursor-pointer'
                                                        : 'text-neutral-300 cursor-not-allowed'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <p className="text-xs text-neutral-400 text-center py-2">Belum ada periode</p>
                    )}
                </div>
            )}
        </div>
    );
}
