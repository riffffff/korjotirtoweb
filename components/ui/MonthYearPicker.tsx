'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export interface MonthYearOption {
    value: string; // YYYY-MM
    label: string;
}

interface MonthYearPickerProps {
    value: string;
    options: MonthYearOption[];
    onChange: (value: string) => void;
    allowAll?: boolean;
    allLabel?: string;
    placeholder?: string;
    ariaLabel?: string;
    fullWidthMobile?: boolean;
    popoverAlign?: 'right' | 'left' | 'left-mobile-right-md';
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export default function MonthYearPicker({
    value,
    options,
    onChange,
    allowAll = false,
    allLabel = 'Semua bulan',
    placeholder = 'Pilih periode',
    ariaLabel = 'Pilih periode bulan',
    fullWidthMobile = false,
    popoverAlign = 'right',
}: MonthYearPickerProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [viewedYear, setViewedYear] = useState<number | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const optionMap = useMemo(() => {
        const map = new Map<string, MonthYearOption>();
        for (const opt of options) {
            map.set(opt.value, opt);
        }
        return map;
    }, [options]);

    const availableYears = useMemo(() => {
        const years = new Set<number>();
        for (const opt of options) {
            const year = Number(opt.value.split('-')[0]);
            if (!Number.isNaN(year)) years.add(year);
        }
        return Array.from(years).sort((a, b) => a - b);
    }, [options]);

    const activeYear = useMemo(() => {
        if (viewedYear !== null && availableYears.includes(viewedYear)) return viewedYear;
        if (value && value !== 'all') {
            const selectedYear = Number(value.split('-')[0]);
            if (availableYears.includes(selectedYear)) return selectedYear;
        }
        return availableYears[availableYears.length - 1] ?? new Date().getFullYear();
    }, [viewedYear, availableYears, value]);

    const currentYearIndex = availableYears.indexOf(activeYear);
    const hasPrevYear = currentYearIndex > 0;
    const hasNextYear = currentYearIndex >= 0 && currentYearIndex < availableYears.length - 1;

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
        return optionMap.get(value)?.label ?? value;
    }, [allowAll, allLabel, optionMap, placeholder, value]);

    const handleToggle = () => {
        setIsOpen((prev) => {
            const next = !prev;
            if (next) {
                if (value && value !== 'all') {
                    const y = Number(value.split('-')[0]);
                    if (!Number.isNaN(y)) setViewedYear(y);
                } else if (availableYears.length > 0) {
                    setViewedYear(availableYears[availableYears.length - 1]);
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

    return (
        <div ref={containerRef} className={`relative ${fullWidthMobile ? 'w-full md:w-auto' : 'shrink-0'}`}>
            <button
                type="button"
                onClick={handleToggle}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-label={ariaLabel}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    fullWidthMobile ? 'w-full md:w-auto justify-between' : ''
                } ${
                    isOpen
                        ? 'bg-white border-neutral-400 text-neutral-900'
                        : 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-700'
                }`}
            >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span className="truncate whitespace-nowrap">{selectedLabel}</span>
                </span>
                <ChevronDown
                    className={`w-3.5 h-3.5 text-neutral-400 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {isOpen && (
                <div
                    role="dialog"
                    aria-label={ariaLabel}
                    className={`absolute ${alignClass} top-full mt-1.5 z-30 w-60 rounded-xl bg-white border border-neutral-200 shadow-lg p-3 animate-fade-in`}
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
                            {availableYears.length > 0 && <div className="my-2.5 border-t border-neutral-100" />}
                        </>
                    )}

                    {availableYears.length > 0 ? (
                        <>
                            {/* Year Navigation */}
                            <div className="flex items-center justify-between mb-2 px-0.5">
                                <button
                                    type="button"
                                    disabled={!hasPrevYear}
                                    onClick={() => hasPrevYear && setViewedYear(availableYears[currentYearIndex - 1])}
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
                                    onClick={() => hasNextYear && setViewedYear(availableYears[currentYearIndex + 1])}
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
                                    const isAvailable = optionMap.has(monthKey);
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

