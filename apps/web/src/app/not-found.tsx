'use client';

import React from 'react';
import Link from 'next/link';
import { useLocale } from '@/components/providers';
import { BeComingMark, Button, Card } from '@/components/ui';

export default function NotFoundPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <Card className="w-full max-w-md space-y-5 p-7 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-borderSubtle bg-elevated text-accent">
          <BeComingMark className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <p className="font-en text-xs font-bold text-accent">404</p>
          <h1 className="text-xl font-bold text-ink">
            {isAr ? 'الصفحة غير موجودة' : 'Page not found'}
          </h1>
          <p className="text-xs leading-relaxed text-muted">
            {isAr
              ? 'الرابط اللي فتحته غير موجود أو تم نقله. تقدر ترجع للصفحة الرئيسية وتكمّل يومك.'
              : 'The page you requested does not exist or moved. Return home to continue.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-4 pt-1">
          <Link href="/">
            <Button>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</Button>
          </Link>
          <Link href="/planner" className="text-xs font-medium text-muted hover:text-ink hover:underline">
            {isAr ? 'الأهداف والقوائم' : 'Goals & Lists'}
          </Link>
        </div>
      </Card>
    </div>
  );
}

