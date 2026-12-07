'use client';

import { useEffect, useRef, useState } from 'react';
import { Clock, Wallet, X } from 'lucide-react';
import { formatCurrency } from '@/lib/formatCurrency';
import { useSidebar } from '@/components/layout/AppLayout';
import type { CustomerPaymentProofStatus } from '@/services/client/payment-proof.client';

interface PaymentBottomBarProps {
    totalAmount: number;
    unpaidBillsCount: number;
    isAdmin: boolean;
    proofStatus: CustomerPaymentProofStatus['status'] | null;
    isOpen: boolean;
    onOpen: () => void;
    onClose: () => void;
    children: React.ReactNode;
}

export default function PaymentBottomBar({
    totalAmount,
    unpaidBillsCount,
    isAdmin,
    proofStatus,
    isOpen,
    onOpen,
    onClose,
    children,
}: PaymentBottomBarProps) {
    const { isCollapsed } = useSidebar();
    const [shouldRender, setShouldRender] = useState(isOpen);
    const [isAnimating, setIsAnimating] = useState(false);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (isOpen) {
            setShouldRender(true);
            const timer = setTimeout(() => {
                setIsAnimating(true);
            }, 15);
            return () => clearTimeout(timer);
        } else {
            setIsAnimating(false);
            const timer = setTimeout(() => {
                setShouldRender(false);
            }, 280);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    // Lock body scroll while sheet is open on mobile/tablet
    useEffect(() => {
        if (!shouldRender) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !document.querySelector('.z-50')) {
                onCloseRef.current();
            }
        };
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [shouldRender]);

    const isPendingOnline = proofStatus === 'PENDING';
    const showPendingButton = isPendingOnline && !isAdmin;

    return (
        <>
            {/* Docked Sticky Bottom Action Bar (mobile & tablet; desktop uses inline card) */}
            <div
                className={`lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_-6px_24px_rgba(15,23,42,0.08)] ${
                    isAdmin
                        ? `md:transition-[left] md:duration-300 ${isCollapsed ? 'md:left-16' : 'md:left-64'}`
                        : ''
                }`}
            >
                <div
                    className={`${isAdmin ? 'w-full' : 'max-w-6xl mx-auto'} px-4 md:px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3`}
                >
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            {isPendingOnline ? (
                                <>
                                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                                    <p className="text-[11px] font-semibold text-amber-700 truncate">
                                        Menunggu Konfirmasi
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="text-[11px] font-medium text-neutral-500">Total Tagihan</p>
                                    {unpaidBillsCount > 0 && (
                                        <span className="text-[10px] font-semibold text-orange-700 bg-orange-50 border border-orange-200/70 px-1.5 py-0.5 rounded-full shrink-0">
                                            {unpaidBillsCount} bln
                                        </span>
                                    )}
                                </>
                            )}
                        </div>
                        <p className="text-lg font-bold text-neutral-900 leading-tight truncate">
                            {formatCurrency(totalAmount)}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onOpen}
                        className={`shrink-0 min-w-34 sm:min-w-38 px-7 sm:px-8 py-3.5 rounded-xl font-semibold text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-xs ${
                            showPendingButton
                                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20'
                                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20'
                        }`}
                    >
                        {showPendingButton ? (
                            <>
                                <Clock className="w-5 h-5 shrink-0" />
                                <span>Status</span>
                            </>
                        ) : (
                            <>
                                <Wallet className="w-5 h-5 shrink-0" />
                                <span>Bayar</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Bottom Sheet Drawer for Payment */}
            {shouldRender && (
                <div className="lg:hidden">
                    {/* Backdrop */}
                    <div
                        className={`fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
                            isAnimating ? 'opacity-100' : 'opacity-0'
                        }`}
                        onClick={onClose}
                        aria-hidden="true"
                    />

                    {/* Sheet */}
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Pembayaran Tagihan"
                        className={`fixed inset-x-0 bottom-0 z-40 md:max-w-lg md:mx-auto bg-white rounded-t-3xl shadow-2xl max-h-[88dvh] flex flex-col transition-transform duration-300 ease-out will-change-transform ${
                            isAnimating ? 'translate-y-0' : 'translate-y-full'
                        }`}
                    >
                        {/* Drag Handle */}
                        <div className="w-10 h-1 bg-neutral-200 rounded-full mx-auto mt-3 mb-1 shrink-0" />

                        {/* Sheet Header */}
                        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-neutral-100 shrink-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                    <Wallet className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <h2 className="font-bold text-neutral-800 text-sm leading-tight">
                                        {isAdmin ? 'Pembayaran Tagihan' : 'Bayar Online'}
                                    </h2>
                                    <p className="text-xs text-neutral-500 truncate">
                                        Sisa tagihan:{' '}
                                        <span className="font-semibold text-neutral-700">
                                            {formatCurrency(totalAmount)}
                                        </span>
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-2 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0"
                                aria-label="Tutup pembayaran"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Sheet Body */}
                        <div className="overflow-y-auto px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                            {children}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
