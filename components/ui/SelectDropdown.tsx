'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectDropdownOption<T extends string = string> {
    value: T;
    label: string;
}

interface SelectDropdownProps<T extends string = string> {
    value: T;
    options: SelectDropdownOption<T>[];
    onChange: (value: T) => void;
    ariaLabel?: string;
    icon?: React.ReactNode;
    fullWidthMobile?: boolean;
    popoverAlign?: 'right' | 'left';
}

export default function SelectDropdown<T extends string = string>({
    value,
    options,
    onChange,
    ariaLabel = 'Pilih opsi',
    icon,
    fullWidthMobile = false,
    popoverAlign = 'right',
}: SelectDropdownProps<T>) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find((opt) => opt.value === value);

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

    return (
        <div ref={containerRef} className={`relative ${fullWidthMobile ? 'w-full sm:w-auto' : 'shrink-0'}`}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-label={ariaLabel}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    fullWidthMobile ? 'w-full sm:w-auto justify-between' : ''
                } ${
                    isOpen
                        ? 'bg-white border-neutral-400 text-neutral-900'
                        : 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-700'
                }`}
            >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                    {icon}
                    <span className="truncate whitespace-nowrap">{selectedOption?.label ?? value}</span>
                </span>
                <ChevronDown
                    className={`w-3.5 h-3.5 text-neutral-400 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {isOpen && (
                <div
                    role="listbox"
                    aria-label={ariaLabel}
                    className={`absolute ${popoverAlign === 'left' ? 'left-0' : 'right-0'} top-full mt-1.5 z-30 min-w-44 rounded-xl bg-white border border-neutral-200 shadow-lg p-1.5 animate-fade-in`}
                >
                    {options.map((opt) => {
                        const isSelected = opt.value === value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                    onChange(opt.value);
                                    setIsOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                                    isSelected
                                        ? 'bg-blue-50 text-blue-700 font-semibold'
                                        : 'text-neutral-700 hover:bg-neutral-100 font-medium'
                                }`}
                            >
                                <span className="whitespace-nowrap">{opt.label}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

