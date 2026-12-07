'use client';
import { useState, useRef } from 'react';
import { formatCurrency } from '@/lib/formatCurrency';
import { Wallet } from 'lucide-react';
import PasswordConfirm from '@/components/ui/PasswordConfirm';

type PaymentSectionProps = {
    totalAmount: number;
    customerBalance?: number; // Customer's saved balance (deposit)
    onPay?: (amountPaid: number, saveToBalance: number, balanceUsed: number) => void | Promise<void>;
    embedded?: boolean;
}

export default function PaymentSection({
    totalAmount,
    customerBalance = 0,
    onPay,
    embedded = false,
}: PaymentSectionProps) {
    const [amountPaid, setAmountPaid] = useState<string>('');
    const [saveToBalance, setSaveToBalance] = useState<string>('');
    const [useBalance, setUseBalance] = useState(false);
    const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
    const [isPaying, setIsPaying] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const paidValue = parseInt(amountPaid.replace(/\D/g, '')) || 0;
    const saveValue = parseInt(saveToBalance.replace(/\D/g, '')) || 0;

    const usableDeposit = useBalance ? Math.min(customerBalance, totalAmount) : 0;
    const remainingToPay = Math.max(0, Math.round(totalAmount - usableDeposit));
    const effectivePaid = paidValue + usableDeposit;
    const difference = effectivePaid - totalAmount;
    const isEnough = effectivePaid >= totalAmount;
    const change = Math.max(0, difference);
    const cashChange = change - saveValue;

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value.replace(/\D/g, '');
        setAmountPaid(value);
        setSaveToBalance('');
    };

    const handleSelectQuickCash = (amount: number) => {
        setAmountPaid(String(amount));
        setSaveToBalance('');
    };

    const handleSaveChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value.replace(/\D/g, '');
        const numValue = parseInt(value) || 0;
        if (numValue <= change) {
            setSaveToBalance(value);
        }
    };

    const handleQuickSave = (amount: number) => {
        if (amount <= change) {
            setSaveToBalance(amount.toString());
        }
    };

    const handleFocus = () => {
        setTimeout(() => {
            inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
    };

    const handlePayClick = () => {
        if (effectivePaid > 0) {
            setShowPasswordConfirm(true);
        }
    };

    const handlePayConfirmed = async () => {
        setShowPasswordConfirm(false);
        setIsPaying(true);
        try {
            await onPay?.(paidValue, saveValue, usableDeposit);
            setAmountPaid('');
            setSaveToBalance('');
            setUseBalance(false);
        } finally {
            setIsPaying(false);
        }
    };

    const quickCashOptions = (() => {
        if (remainingToPay <= 0) return [];
        const candidates = [
            Math.ceil(remainingToPay / 10000) * 10000,
            Math.ceil(remainingToPay / 50000) * 50000,
            Math.ceil(remainingToPay / 100000) * 100000,
        ].filter((val) => val > remainingToPay);
        return Array.from(new Set(candidates)).slice(0, 2);
    })();

    const quickSaveAmounts = [100, 200, 300, 500, 1000].filter(amt => amt <= change);

    return (
        <div className={embedded ? 'space-y-4' : 'bg-linear-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-4 space-y-4 shadow-sm'}>
            {!embedded && <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                    <Wallet className="w-4 h-4 text-white" />
                </div>
                <p className="text-sm font-semibold text-blue-700">Pembayaran</p>
            </div>}

            {/* Use Customer Balance Toggle */}
            {customerBalance > 0 && (
                <div className="bg-cyan-50 rounded-lg p-3 border border-cyan-200">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-cyan-700">Gunakan Saldo</p>
                            <p className="text-xs text-cyan-600">{formatCurrency(customerBalance)} tersedia</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setUseBalance(!useBalance)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                useBalance ? 'bg-cyan-500' : 'bg-neutral-300'
                            }`}
                        >
                            <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                    useBalance ? 'translate-x-6' : 'translate-x-1'
                                }`}
                            />
                        </button>
                    </div>
                    {useBalance && (
                        <p className="text-xs text-cyan-600 mt-2 pt-2 border-t border-cyan-200">
                            ✓ Saldo {formatCurrency(usableDeposit)} akan digunakan
                        </p>
                    )}
                </div>
            )}

            {/* Input */}
            <div>
                <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-neutral-600">
                        {useBalance ? 'Tambahan Uang Cash' : 'Jumlah Uang'}
                    </label>
                    <span className="text-[11px] text-neutral-400">
                        Tagihan: {formatCurrency(remainingToPay)}
                    </span>
                </div>
                <input
                    ref={inputRef}
                    type="text"
                    inputMode="numeric"
                    value={amountPaid ? formatCurrency(parseInt(amountPaid)).replace('Rp', '').trim() : ''}
                    onChange={handleInputChange}
                    onFocus={handleFocus}
                    placeholder="0"
                    className="w-full px-3 py-3 text-xl font-bold border-2 border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-center bg-white"
                />

                {/* Quick nominal chips */}
                {remainingToPay > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                        <button
                            type="button"
                            onClick={() => handleSelectQuickCash(remainingToPay)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                                paidValue === remainingToPay
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                            }`}
                        >
                            Uang Pas ({formatCurrency(remainingToPay)})
                        </button>
                        {quickCashOptions.map((amt) => (
                            <button
                                key={amt}
                                type="button"
                                onClick={() => handleSelectQuickCash(amt)}
                                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                    paidValue === amt
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                                }`}
                            >
                                {formatCurrency(amt)}
                            </button>
                        ))}
                    </div>
                )}

                {useBalance && paidValue > 0 && (
                    <p className="text-xs text-blue-600 text-center mt-1.5">
                        Total: {formatCurrency(effectivePaid)} (Saldo + Cash)
                    </p>
                )}
            </div>

            {/* Save to Balance - only show if there's change */}
            {isEnough && change > 0 && (
                <div className="bg-emerald-50 rounded-lg p-3 space-y-2 border border-emerald-100">
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-emerald-700">Kembalian Total</span>
                        <span className="font-bold text-emerald-700">{formatCurrency(change)}</span>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-neutral-600 block mb-1">Simpan ke Saldo</label>
                        <input
                            type="text"
                            inputMode="numeric"
                            value={saveToBalance ? formatCurrency(parseInt(saveToBalance)).replace('Rp', '').trim() : ''}
                            onChange={handleSaveChange}
                            placeholder="0"
                            className="w-full px-3 py-2 text-sm font-semibold border border-emerald-200 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-center bg-white"
                        />
                    </div>

                    {quickSaveAmounts.length > 0 && (
                        <div className="flex gap-1 flex-wrap">
                            {quickSaveAmounts.map(amt => (
                                <button
                                    key={amt}
                                    type="button"
                                    onClick={() => handleQuickSave(amt)}
                                    className={`px-2 py-1 text-xs rounded-md transition ${
                                        saveValue === amt
                                            ? 'bg-emerald-500 text-white'
                                            : 'bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                >
                                    {formatCurrency(amt)}
                                </button>
                            ))}
                        </div>
                    )}

                    {saveValue > 0 && (
                        <div className="flex justify-between items-center pt-2 border-t border-emerald-200">
                            <span className="text-sm text-neutral-600">Kembalian Cash</span>
                            <span className="font-bold text-neutral-800">{formatCurrency(cashChange)}</span>
                        </div>
                    )}
                </div>
            )}

            {/* Live payment preview */}
            {effectivePaid > 0 && (!isEnough || change === 0) && (
                <div className={`py-2.5 px-3 rounded-xl text-center border ${isEnough ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}`}>
                    <p className={`text-xs ${isEnough ? 'text-green-600' : 'text-orange-600'}`}>
                        {!isEnough ? 'Sisa Tagihan Setelah Bayar' : 'Status Pembayaran'}
                    </p>
                    <p className={`text-base font-bold ${isEnough ? 'text-green-700' : 'text-orange-700'}`}>
                        {!isEnough ? formatCurrency(Math.abs(difference)) : '✓ LUNAS (Uang Pas)'}
                    </p>
                </div>
            )}

            {/* Pay Button */}
            <button
                type="button"
                onClick={handlePayClick}
                disabled={effectivePaid === 0 || isPaying}
                className={`w-full py-3 rounded-xl font-semibold text-white transition ${effectivePaid > 0 && !isPaying
                    ? 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
                    : 'bg-neutral-300 cursor-not-allowed'
                    }`}
            >
                {isPaying ? 'Memproses...' : effectivePaid === 0 ? 'Masukkan Nominal' : `Bayar ${formatCurrency(effectivePaid)}`}
            </button>

            {/* Password Confirmation Modal */}
            <PasswordConfirm
                isOpen={showPasswordConfirm}
                onClose={() => setShowPasswordConfirm(false)}
                onConfirm={handlePayConfirmed}
                title="Konfirmasi Pembayaran"
                description={`Masukkan password admin untuk memproses pembayaran ${formatCurrency(effectivePaid)}.`}
                confirmText="Bayar"
                loading={isPaying}
            />
        </div>
    );
}
