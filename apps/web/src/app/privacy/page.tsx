'use client';

import React from 'react';
import Link from 'next/link';
import { useLocale } from '@/components/providers';
import { Button, Card } from '@/components/ui';

export default function PrivacyPolicyPage() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-md border border-borderSubtle bg-elevated px-2.5 py-0.5 text-[11px] font-semibold text-amberTech">
            {isAr ? 'مسودة للمراجعة — Draft for Owner Review' : 'Draft for Owner Review'}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-ink">
            {isAr ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy Policy & Data Handling'}
          </h1>
          <p className="mt-1 text-xs text-muted">
            {isAr
              ? 'توضح هذه الصفحة ما يجمعه تطبيق Be Coming فعلياً وكيف تتحكم في بياناتك.'
              : 'Explains what Be Coming stores and how you control or delete your data.'}
          </p>
        </div>
        <Link href="/">
          <Button variant="secondary">{isAr ? 'العودة للرئيسية' : 'Back Home'}</Button>
        </Link>
      </div>

      <Card className="space-y-4 text-sm leading-relaxed text-ink">
        <section className="space-y-1.5">
          <h2 className="text-base font-bold">
            {isAr ? '1. البيانات التي تحفظها في حسابك' : '1. Data Stored in Your Account'}
          </h2>
          <p className="text-muted">
            {isAr
              ? 'يحفظ التطبيق فقط البيانات التي تدخلها بنفسك: الاسم والبريد الإلكتروني وكلمة المرور المشفرة، وبيانات الجسم والأهداف، والوجبات والمياه، والوزن وصور التقدم والخطوات والنوم، والعادات واليوميات، والمصاريف المالية، والقوائم، وسجل محادثات المساعد.'
              : 'Be Coming stores only what you enter: name, email, hashed password, body metrics and goals, nutrition and hydration logs, weight, progress photos, steps/sleep logs, habits and daily journals, money transactions, checklists, and assistant conversations.'}
          </p>
        </section>

        <section className="space-y-1.5 border-t border-borderSubtle pt-4">
          <h2 className="text-base font-bold">
            {isAr ? '2. المزامنة والإشعارات والذكاء الاصطناعي' : '2. Sync, Push & AI Processing'}
          </h2>
          <p className="text-muted">
            {isAr
              ? 'لا يستخدم التطبيق أي ملفات تتبع إعلانية. عند تفعيل إشعارات الخلفية (Web Push) يُحفظ مفتاح الاشتراك لإرسال تذكيرات المياه والوجبات فقط. وعند تفعيل مزود ذكاء اصطناعي خارجي (مثل Gemini أو OpenAI) تُرسل رسائلك وسياقك فقط لإنتاج الرد.'
              : 'No advertising trackers are used. Web Push subscriptions are stored solely for reminders. If an external LLM provider key is configured, your prompt and context are sent only to generate your reply.'}
          </p>
        </section>

        <section className="space-y-1.5 border-t border-borderSubtle pt-4">
          <h2 className="text-base font-bold">
            {isAr ? '3. حقك الكامل في التصدير والحذف' : '3. Export & Permanent Deletion'}
          </h2>
          <p className="text-muted">
            {isAr
              ? 'يمكنك في أي وقت من صفحة الإعدادات تنزيل نسخة JSON كاملة من جميع بياناتك، أو تصفير السجلات، أو حذف الحساب وكل السجلات المرتبطة به نهائياً من قاعدة البيانات.'
              : 'From Settings, you can export a complete JSON copy of your records, clear logs, or permanently delete your account and all associated records.'}
          </p>
        </section>
      </Card>
    </div>
  );
}

