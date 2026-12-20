'use client';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import Logo from '@/components/ui/Logo';
import { BarChart3, Users, Upload, Settings, ChevronsLeft, ChevronsRight, LogOut, WalletCards } from 'lucide-react';

const navItems = [
    { label: 'Dashboard', href: '/admin/dashboard', icon: BarChart3, adminOnly: true },
    { label: 'Pelanggan', href: '/', icon: Users },
    { label: 'Pembayaran Online', href: '/admin/payment-proofs', icon: WalletCards, adminOnly: true },
    { label: 'Import Data', href: '/admin/import', icon: Upload, adminOnly: true },
    { label: 'Pengaturan', href: '/admin/settings', icon: Settings, adminOnly: true },
];

interface SidebarProps {
    isCollapsed: boolean;
    onToggle: () => void;
}

export default function Sidebar({ isCollapsed, onToggle }: SidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const { isAdmin, logout } = useAuth();
    const showItems = isAdmin
        ? navItems
        : navItems;

    return (
        <aside
            className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 z-30 overflow-hidden bg-neutral-800 text-white transition-[width] duration-200 ease-out ${
                isCollapsed ? 'md:w-16' : 'md:w-64'
            }`}
        >
            <div className="h-[61px] px-2.5 border-b border-neutral-700 flex items-center shrink-0">
                <div
                    className={`overflow-hidden transition-[width,opacity] duration-150 ease-out ${
                        isCollapsed ? 'w-0 opacity-0 pointer-events-none' : 'w-44 opacity-100 pl-1.5'
                    }`}
                >
                    <Logo size="md" theme="dark" showText={true} />
                </div>
                <button
                    type="button"
                    onClick={onToggle}
                    className="w-11 h-11 rounded-lg hover:bg-neutral-700 transition-colors shrink-0 inline-flex items-center justify-center ml-auto"
                    title={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                    aria-label={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                >
                    {isCollapsed ? <ChevronsRight className="w-5 h-5" /> : <ChevronsLeft className="w-5 h-5" />}
                </button>
            </div>

            <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto overflow-x-hidden">
                {showItems.map(({ label, href, icon: Icon }) => {
                    const isActive = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
                    return (
                        <Link
                            key={href}
                            href={href}
                            aria-current={isActive ? 'page' : undefined}
                            className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-colors ${
                                isActive
                                    ? 'bg-blue-600 text-white'
                                    : 'text-neutral-300 hover:bg-neutral-700 hover:text-white'
                            }`}
                            title={isCollapsed ? label : undefined}
                        >
                            <Icon className="w-5 h-5 shrink-0" />
                            <span
                                className={`font-medium whitespace-nowrap transition-opacity duration-150 ${
                                    isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                                }`}
                            >
                                {label}
                            </span>
                        </Link>
                    );
                })}
            </nav>

            <div className="px-2.5 py-3 border-t border-neutral-700 shrink-0">
                <button
                    type="button"
                    onClick={() => {
                        void logout().then(() => router.push('/'));
                    }}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left text-neutral-300 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                    title={isCollapsed ? 'Keluar' : undefined}
                >
                    <LogOut className="w-5 h-5 shrink-0" />
                    <span
                        className={`font-medium whitespace-nowrap transition-opacity duration-150 ${
                            isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                        }`}
                    >
                        Keluar
                    </span>
                </button>
                <p
                    className={`px-3 pt-2 h-6 text-xs text-neutral-500 whitespace-nowrap overflow-hidden transition-opacity duration-150 ${
                        isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    }`}
                >
                    © {new Date().getFullYear()} Korjo Tirto
                </p>
            </div>
        </aside>
    );
}
