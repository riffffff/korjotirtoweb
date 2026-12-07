import type { ReactNode } from 'react';

interface PageHeaderProps {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
    leftAction?: ReactNode;
    containerClassName?: string;
}

export default function PageHeader({
    title,
    subtitle,
    actions,
    leftAction,
    containerClassName = 'w-full',
}: PageHeaderProps) {
    return (
        <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-neutral-100">
            <div className={`${containerClassName} px-4 md:px-6 py-3 md:py-4 flex items-center justify-between gap-3 md:gap-4`}>
                <div className="flex items-center gap-3 min-w-0">
                    {leftAction}
                    <div className="min-w-0">
                        <h1 className="text-lg md:text-xl font-bold text-neutral-800 truncate">{title}</h1>
                        {subtitle && <p className="text-xs md:text-sm text-neutral-500 truncate">{subtitle}</p>}
                    </div>
                </div>
                {actions}
            </div>
        </header>
    );
}
