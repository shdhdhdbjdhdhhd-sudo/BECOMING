'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ThemeProvider } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import { dict, Locale } from '@/lib/i18n';
import {
  flushOfflineQueue,
  mydayApi,
  setStoredToken,
  trySilentRefresh,
} from '@/lib/api';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (typeof dict)['ar'] | (typeof dict)['en'];
  isRtl: boolean;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside Providers');
  return ctx;
}

interface DateContextValue {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  todayStr: string;
  isToday: boolean;
  shiftDate: (deltaDays: number) => void;
}

const DateContext = createContext<DateContextValue | null>(null);

export function useSelectedDate() {
  const ctx = useContext(DateContext);
  if (!ctx) throw new Error('useSelectedDate must be used inside Providers');
  return ctx;
}

interface AuthContextValue {
  user: { id: string; email: string; name: string } | null;
  loading: boolean;
  setSession: (token: string, user: { id: string; email: string; name: string }) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside Providers');
  return ctx;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  const [locale, setLocaleState] = useState<Locale>('ar');
  const [todayStr] = useState<string>(getTodayKey);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey);
  const [user, setUser] = useState<{ id: string; email: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('becoming_locale') as Locale | null;
    if (saved === 'en' || saved === 'ar') {
      setLocaleState(saved);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('becoming_locale', locale);
  }, [locale]);

  // Restore session cleanly via HttpOnly refresh cookie (no token in localStorage)
  useEffect(() => {
    let active = true;
    trySilentRefresh()
      .then((res) => {
        if (!active) return;
        if (res?.user) {
          setUser(res.user);
        } else {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    const handleOnline = async () => {
      const count = await flushOfflineQueue();
      if (count > 0) {
        toast.success(`Synced ${count} offline action(s)`);
        queryClient.invalidateQueries();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [queryClient]);

  const setSession = useCallback(
    (token: string, u: { id: string; email: string; name: string }) => {
      setStoredToken(token);
      setUser(u);
      queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    mydayApi.auth.logout().catch(() => undefined);
    setStoredToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const shiftDate = useCallback(
    (deltaDays: number) => {
      const d = new Date(`${selectedDate}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + deltaDays);
      setSelectedDate(d.toISOString().slice(0, 10));
    },
    [selectedDate],
  );

  const localeValue = useMemo(
    () => ({
      locale,
      setLocale: setLocaleState,
      t: dict[locale],
      isRtl: locale === 'ar',
    }),
    [locale],
  );

  const dateValue = useMemo(
    () => ({
      selectedDate,
      setSelectedDate,
      todayStr,
      isToday: selectedDate === todayStr,
      shiftDate,
    }),
    [selectedDate, todayStr, shiftDate],
  );

  const authValue = useMemo(
    () => ({
      user,
      loading,
      setSession,
      logout,
    }),
    [user, loading, setSession, logout],
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <LocaleContext.Provider value={localeValue}>
          <DateContext.Provider value={dateValue}>
            <AuthContext.Provider value={authValue}>
              {children}
              <Toaster richColors position="top-center" />
            </AuthContext.Provider>
          </DateContext.Provider>
        </LocaleContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
