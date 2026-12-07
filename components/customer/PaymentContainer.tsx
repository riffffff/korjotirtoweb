'use client';

import { useState } from 'react';

type PaymentContainerProps = {
    isAdmin: boolean;
    cashPayment: React.ReactNode;
    onlinePayment: React.ReactNode;
    inSheet?: boolean;
};

export default function PaymentContainer({
    isAdmin,
    cashPayment,
    onlinePayment,
    inSheet = false,
}: PaymentContainerProps) {
    const [selectedTab, setSelectedTab] = useState<'cash' | 'online' | null>(null);
    const activeTab: 'cash' | 'online' = isAdmin ? (selectedTab ?? 'cash') : 'online';

    const tabSwitcher = isAdmin ? (
        <div
            className={`grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-xl ${inSheet ? 'mb-4' : 'mt-3'}`}
            role="tablist"
            aria-label="Metode pembayaran"
        >
            <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'cash'}
                onClick={() => setSelectedTab('cash')}
                className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    activeTab === 'cash' ? 'bg-white text-blue-700 shadow-xs' : 'text-neutral-500 hover:text-neutral-700'
                }`}
            >
                Bayar di Loket
            </button>
            <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'online'}
                onClick={() => setSelectedTab('online')}
                className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    activeTab === 'online' ? 'bg-white text-blue-700 shadow-xs' : 'text-neutral-500 hover:text-neutral-700'
                }`}
            >
                Bayar Online
            </button>
        </div>
    ) : null;

    const content = (
        <>
            <div className={activeTab === 'cash' && isAdmin ? 'block' : 'hidden'}>
                {cashPayment}
            </div>
            <div className={activeTab === 'online' || !isAdmin ? 'block' : 'hidden'}>
                {onlinePayment}
            </div>
        </>
    );

    if (inSheet) {
        return (
            <div>
                {tabSwitcher}
                {content}
            </div>
        );
    }

    return (
        <section className="bg-white border border-blue-200 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 pb-0">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-neutral-800">
                        {isAdmin ? 'Pembayaran' : 'Bayar Online'}
                    </h2>
                    {!isAdmin && (
                        <span className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
                            Transfer Bank
                        </span>
                    )}
                </div>
                {tabSwitcher}
            </div>
            <div className="p-4">
                {content}
            </div>
        </section>
    );
}
