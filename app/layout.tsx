import "./globals.css";
import { cookies } from 'next/headers';
import { ThemeModeScript } from 'flowbite-react';
import { Inter, Poppins } from 'next/font/google';
import { AuthProvider } from '@/context/AuthContext';
import { SidebarProvider } from '@/components/layout/AppLayout';
import { ImportJobProvider } from '@/context/ImportJobContext';
import FloatingImportProgress from '@/components/import/FloatingImportProgress';
import { authCookie, getSessionUserFromToken } from '@/lib/auth';
import type { Metadata, Viewport } from 'next';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-poppins',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Korjo Tirto - Sistem Pembayaran Air',
  description: 'Sistem Pembayaran Air HIPPAM Sukorejo',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icons/icon-192x192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Korjo Tirto',
  },
};

export const viewport: Viewport = {
  themeColor: '#0288d1',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const initialUser = getSessionUserFromToken(cookieStore.get(authCookie.name)?.value);

  return (
    <html lang="id" suppressHydrationWarning className={`${inter.variable} ${poppins.variable}`}>
      <head>
        <ThemeModeScript />

      </head>
      <body className="font-sans">
        <AuthProvider initialUser={initialUser}>
          <ImportJobProvider>
            <SidebarProvider>
              {children}
              <FloatingImportProgress />
            </SidebarProvider>
          </ImportJobProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
