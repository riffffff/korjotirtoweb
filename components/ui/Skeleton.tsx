interface SkeletonProps {
    className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
    return (
        <div className={`animate-pulse bg-neutral-200/80 rounded ${className}`} />
    );
}

export function SkeletonCard({ isAdmin = false }: { isAdmin?: boolean }) {
    return (
        <div className="bg-white rounded-xl p-4 border border-neutral-100">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                    <div className="space-y-1.5 min-w-0 flex-1">
                        <Skeleton className="h-4 w-32 max-w-full" />
                        {isAdmin && <Skeleton className="h-3 w-24" />}
                    </div>
                </div>
                <div className="space-y-1.5 shrink-0">
                    <Skeleton className="h-3 w-16 ml-auto" />
                    <Skeleton className="h-4 w-20 ml-auto" />
                </div>
            </div>
            {isAdmin && (
                <div className="mt-2 pt-2 border-t border-neutral-100">
                    <Skeleton className="h-3 w-44" />
                </div>
            )}
        </div>
    );
}

export function SkeletonList({
    count = 6,
    isAdmin = false,
}: {
    count?: number;
    isAdmin?: boolean;
}) {
    return (
        <div className={isAdmin ? 'space-y-3' : 'grid grid-cols-1 md:grid-cols-2 gap-3'}>
            {Array.from({ length: count }).map((_, i) => (
                <SkeletonCard key={i} isAdmin={isAdmin} />
            ))}
        </div>
    );
}

export function SkeletonDetailCard() {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 items-start">
            {/* Left Column: Riwayat Tagihan */}
            <div className="space-y-4">
                <div className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-5 w-32" />
                    </div>

                    <div className="py-1 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <Skeleton className="w-2.5 h-2.5 rounded-full shrink-0" />
                            <div className="space-y-1.5">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="h-3 w-24" />
                            </div>
                        </div>
                        <div className="space-y-1.5 text-right">
                            <Skeleton className="h-4 w-20 ml-auto" />
                            <Skeleton className="h-3 w-14 ml-auto" />
                        </div>
                    </div>

                    {/* Expanded Bill Breakdown */}
                    <div className="pt-3 border-t border-neutral-100 bg-neutral-50/60 rounded-lg px-3 pb-3 space-y-3">
                        <div className="grid grid-cols-3 gap-2 py-2">
                            {[1, 2, 3].map((col) => (
                                <div key={col} className="flex flex-col items-center gap-1.5">
                                    <Skeleton className="h-3 w-10" />
                                    <Skeleton className="h-4 w-12" />
                                </div>
                            ))}
                        </div>
                        <div className="space-y-2 pt-2 border-t border-neutral-100">
                            <div className="flex justify-between">
                                <Skeleton className="h-3.5 w-32" />
                                <Skeleton className="h-3.5 w-16" />
                            </div>
                            <div className="flex justify-between">
                                <Skeleton className="h-3.5 w-44" />
                                <Skeleton className="h-3.5 w-20" />
                            </div>
                            <div className="flex justify-between pt-2 border-t border-dashed border-neutral-200">
                                <Skeleton className="h-4 w-14" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                        </div>
                    </div>

                    <div className="pt-2 border-t border-neutral-100">
                        <Skeleton className="h-8 w-full rounded-lg" />
                    </div>
                </div>
            </div>

            {/* Right Column: Status / Payment + Riwayat Pembayaran */}
            <div className="space-y-4">
                <div className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-col items-center justify-center gap-2 py-5">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-3.5 w-28" />
                </div>

                <div className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
                    <Skeleton className="h-5 w-40" />
                    {[1, 2, 3].map((row) => (
                        <div
                            key={row}
                            className="flex justify-between items-start gap-3 pb-3 border-b border-neutral-100 last:border-0 last:pb-0"
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <Skeleton className="h-4 w-28" />
                                    <Skeleton className="h-4 w-14 rounded" />
                                </div>
                                <Skeleton className="h-3 w-48 max-w-full" />
                            </div>
                            <Skeleton className="h-4 w-20 shrink-0" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function SkeletonOnlinePaymentStatus() {
    return (
        <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-9.5 w-full rounded-lg" />
                </div>
                <div className="space-y-1">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-9.5 w-full rounded-lg" />
                </div>
            </div>
            <div className="space-y-1">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-14 w-full rounded-xl" />
            </div>
            <div className="space-y-1">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-9.5 w-full rounded-lg" />
            </div>
            <Skeleton className="h-10 w-full rounded-xl" />
        </div>
    );
}

export function SkeletonOnlinePayment() {
    return (
        <div className="bg-white rounded-xl border border-blue-200 p-4 space-y-3.5">
            <div className="flex items-center gap-2">
                <Skeleton className="w-8 h-8 rounded-full" />
                <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                </div>
            </div>
            <Skeleton className="h-14 w-full rounded-xl" />
            <SkeletonOnlinePaymentStatus />
        </div>
    );
}

export function SkeletonPaymentContainer() {
    return <SkeletonOnlinePayment />;
}

export function SkeletonBillCard() {
    return (
        <div className="bg-white rounded-xl p-4 border border-neutral-200">
            <div className="flex justify-between items-start">
                <div className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-6 w-20" />
            </div>
        </div>
    );
}

export function SkeletonDashboard() {
    return (
        <div className="space-y-6 md:space-y-8">
            {/* Top 4 KPI + Chart Grid */}
            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-4">
                {[1, 2].map((ring) => (
                    <div key={ring} className="bg-white rounded-xl border border-neutral-200 p-2.5 md:p-4 space-y-3">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                            <Skeleton className="h-4 w-20" />
                            <Skeleton className="h-8 w-full md:w-28 rounded-lg" />
                        </div>
                        <div className="flex flex-col items-center gap-3 pt-1">
                            <Skeleton className="h-24 w-24 rounded-full" />
                            <div className="flex gap-4">
                                <Skeleton className="h-7 w-10" />
                                <Skeleton className="h-7 w-10" />
                            </div>
                        </div>
                    </div>
                ))}

                <div className="col-start-1 row-start-2 md:col-auto md:row-auto bg-white rounded-xl border border-neutral-200 p-3 md:p-4 flex items-center gap-2.5 md:gap-4">
                    <Skeleton className="h-9 w-9 md:h-12 md:w-12 rounded-lg md:rounded-xl shrink-0" />
                    <div className="space-y-2 flex-1">
                        <Skeleton className="h-3.5 w-24 max-w-full" />
                        <Skeleton className="h-6 w-12" />
                    </div>
                </div>

                <div className="col-start-2 row-start-2 md:col-auto md:row-auto bg-white rounded-xl border border-neutral-200 p-3 md:p-4 flex items-center gap-2.5 md:gap-4">
                    <Skeleton className="h-9 w-9 md:h-12 md:w-12 rounded-lg md:rounded-xl shrink-0" />
                    <div className="space-y-2 flex-1">
                        <Skeleton className="h-3.5 w-24 max-w-full" />
                        <Skeleton className="h-6 w-28 max-w-full" />
                    </div>
                </div>

                {/* Payment Trend Chart Card */}
                <div className="col-start-1 row-start-3 col-span-2 md:col-span-2 md:row-auto lg:col-span-4 lg:col-start-auto lg:row-start-auto bg-white rounded-2xl border border-neutral-200 p-4 md:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="space-y-1.5">
                            <Skeleton className="h-5 w-44" />
                            <Skeleton className="h-3 w-32" />
                        </div>
                        <Skeleton className="h-9 w-32 rounded-lg" />
                    </div>
                    <div className="flex items-end justify-between gap-3">
                        <Skeleton className="h-7 w-40" />
                        <Skeleton className="h-5 w-28" />
                    </div>
                    <Skeleton className="h-44 sm:h-52 md:h-56 w-full rounded-xl" />
                </div>
            </div>

            {/* Riwayat per Bulan */}
            <div className="bg-white rounded-2xl border border-neutral-200 p-4 md:p-6 space-y-4">
                <div className="flex items-center justify-between">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-9 w-36 rounded-lg" />
                </div>
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
            </div>

            {/* Insight Operasional (2-col grid) */}
            <div className="space-y-3.5">
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-3 w-64 max-w-full" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 md:p-5 space-y-3">
                        <Skeleton className="h-5 w-44" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                    </div>
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 md:p-5 space-y-3">
                        <Skeleton className="h-5 w-44" />
                        <Skeleton className="h-20 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                    </div>
                </div>
            </div>
        </div>
    );
}

export function SkeletonFormCard() {
    return (
        <div className="bg-white rounded-xl border border-neutral-200 p-4 space-y-4">
            <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-11 w-full rounded-xl" />
            </div>
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
        </div>
    );
}

export function SkeletonImportForm() {
    return (
        <div className="bg-white rounded-2xl border border-neutral-200 p-5 md:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-4 space-y-1.5">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-11 w-full rounded-xl" />
                </div>
                <div className="md:col-span-8 space-y-1.5">
                    <Skeleton className="h-3.5 w-20" />
                    <div className="rounded-xl border-2 border-dashed border-neutral-200 p-3.5 flex items-center gap-3">
                        <Skeleton className="h-9 w-9 rounded-lg shrink-0" />
                        <Skeleton className="h-4 w-40" />
                    </div>
                </div>
            </div>
            <div className="flex justify-end pt-1">
                <Skeleton className="h-10 w-full sm:w-40 rounded-xl" />
            </div>
        </div>
    );
}

export function SkeletonSettingsForm() {
    return (
        <div className="space-y-4">
            {/* Pembayaran Online Card */}
            <div className="bg-white rounded-xl border border-neutral-200 p-4 md:p-6 space-y-4">
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-3.5 w-80 max-w-full" />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                    {[1, 2, 3, 4].map((field) => (
                        <div key={field} className="space-y-1.5">
                            <Skeleton className="h-3.5 w-32" />
                            <Skeleton className="h-10.5 w-full rounded-lg" />
                        </div>
                    ))}
                </div>
                <Skeleton className="h-10 w-full md:w-60 rounded-xl" />
            </div>

            {/* Akun Administrator Card */}
            <div className="bg-white rounded-2xl border border-neutral-200 p-5 md:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <Skeleton className="h-4 w-36" />
                        <Skeleton className="h-3 w-64 max-w-full" />
                    </div>
                    <Skeleton className="h-10 w-full sm:w-40 rounded-xl shrink-0" />
                </div>
            </div>
        </div>
    );
}

export function SkeletonPaymentProofCard() {
    return (
        <article className="bg-white rounded-xl border border-neutral-200 p-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Skeleton className="h-12 w-12 rounded-lg shrink-0" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-52 max-w-full" />
                    </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                    <Skeleton className="h-4 w-20" />
                    <span className="hidden sm:block h-5 w-px bg-slate-200" aria-hidden="true" />
                    <div className="flex items-center gap-1.5">
                        <Skeleton className="h-7.5 w-20 rounded-lg" />
                        <Skeleton className="h-7.5 w-16 rounded-lg" />
                    </div>
                </div>
            </div>
        </article>
    );
}

export function SkeletonPaymentProofList({ count = 3 }: { count?: number }) {
    return (
        <div className="space-y-2">
            {Array.from({ length: count }).map((_, i) => (
                <SkeletonPaymentProofCard key={i} />
            ))}
        </div>
    );
}

export function SkeletonPeriodDetail() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 animate-formal-fade-in">
            <div className="p-4 md:p-6 min-w-0">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                    <div className="space-y-1.5">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="w-7 h-7 rounded-full" />
                </div>
                <div className="space-y-2">
                    {[1, 2, 3].map((item) => (
                        <div key={item} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                            <div className="flex items-center justify-between">
                                <Skeleton className="h-4 w-36" />
                                <Skeleton className="h-4 w-12 rounded" />
                            </div>
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-4 w-28" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="p-4 md:p-6 min-w-0">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                    <div className="space-y-1.5">
                        <Skeleton className="h-4 w-36" />
                        <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="w-7 h-7 rounded-full" />
                </div>
                <div className="space-y-2">
                    {[1, 2, 3].map((item) => (
                        <div key={item} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                            <div className="flex items-center justify-between">
                                <Skeleton className="h-4 w-36" />
                                <Skeleton className="h-4 w-16 rounded" />
                            </div>
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-4 w-28" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
