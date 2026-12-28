'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Be Coming UI Error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-lg border border-borderSubtle bg-surface p-6 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-borderSubtle bg-elevated text-amberTech">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold">حدث خطأ غير متوقع</h2>
          <p className="text-xs text-muted">
            {error.message || 'حدث عطل مؤقت أثناء عرض هذه الصفحة.'}
          </p>
          {error.digest && (
            <p className="font-en text-[11px] text-muted">Error ID: {error.digest}</p>
          )}
        </div>
        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            إعادة المحاولة
          </button>
          <Link href="/" className="text-xs font-medium text-muted hover:text-ink hover:underline">
            العودة للرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
