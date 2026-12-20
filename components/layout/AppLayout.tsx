'use client';
import { useState, useEffect, createContext, useContext } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import Sidebar from './Sidebar';
import MobileAdminNavigation from './MobileAdminNavigation';

interface SidebarContextType {
    isCollapsed: boolean;
    toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
    isCollapsed: false,
    toggleSidebar: () => {},
});

export const useSidebar = () => useContext(SidebarContext);

const SIDEBAR_COLLAPSED_KEY = 'korjo-sidebar-collapsed';

interface SidebarProviderProps {
    children: React.ReactNode;
}

// This component should be placed in root layout.tsx so sidebar doesn't remount
export function SidebarProvider({ children }: SidebarProviderProps) {
    const pathname = usePathname() || '';
    const { isAdmin } = useAuth();
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isHydrated, setIsHydrated] = useState(false);
    const [animateLayout, setAnimateLayout] = useState(false);

    const isLoginRoute = pathname.startsWith('/login');
    const isAdminRoute = pathname.startsWith('/admin');
    const isCustomerDetailPage =
        pathname.startsWith('/customerNumber/') || pathname.startsWith('/customers/');

    // Render admin shell immediately on /admin/* routes (already verified by middleware)
    // to prevent 0px -> 256px sidebar pop-in while client /api/auth/session resolves.
    const showAdminShell = !isLoginRoute && (isAdmin || isAdminRoute);
    const showMobileAdminNav = showAdminShell && !isCustomerDetailPage;

    // Mark home redirect as already handled whenever admin visits any /admin/* route
    useEffect(() => {
        if (isAdminRoute) {
            sessionStorage.setItem('hasVisitedHome', 'true');
        }
    }, [isAdminRoute]);

    // Read from localStorage after hydration without animating the initial restore
    useEffect(() => {
        const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
        if (saved !== null) {
            setIsCollapsed(saved === 'true');
        }
        setIsHydrated(true);
    }, []);

    // Save to localStorage when changed (after hydration)
    useEffect(() => {
        if (isHydrated) {
            localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isCollapsed));
        }
    }, [isCollapsed, isHydrated]);

    const toggleSidebar = () => {
        setAnimateLayout(true);
        setIsCollapsed((prev) => !prev);
    };

    const contentOffsetClass = showAdminShell
        ? `${animateLayout ? 'md:transition-[padding-left] md:duration-200 md:ease-out' : ''} ${
              isCollapsed ? 'md:pl-16' : 'md:pl-64'
          }`
        : '';

    return (
        <SidebarContext.Provider value={{ isCollapsed, toggleSidebar }}>
            <div className={`min-h-screen ${isLoginRoute ? 'bg-white' : 'bg-neutral-50'}`}>
                {showAdminShell && <Sidebar isCollapsed={isCollapsed} onToggle={toggleSidebar} />}
                <div className={contentOffsetClass}>
                    <div className={showMobileAdminNav ? 'pb-24 md:pb-0' : ''}>{children}</div>
                </div>
                <MobileAdminNavigation />
            </div>
        </SidebarContext.Provider>
    );
}

// Wrapper for pages - no longer handles sidebar, just passes through
interface AppLayoutProps {
    children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
    // AppLayout is now just a passthrough since sidebar is in root layout
    return <>{children}</>;
}
