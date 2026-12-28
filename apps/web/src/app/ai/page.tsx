'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Droplets,
  RefreshCw,
  Send,
  ShieldAlert,
  Utensils,
  Wrench,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { mydayApi } from '@/lib/api';
import { useLocale } from '@/components/providers';
import { Badge, Button, Card } from '@/components/ui';

interface ToolTrace {
  name: string;
  summary: string;
  ok: boolean;
}

interface LocalMsg {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  provider?: string;
  tools?: ToolTrace[];
  pendingConfirmation?: {
    action: string;
    label: string;
    promptToConfirm: string;
  };
  warning?: string;
}

function ToolTraceList({
  tools,
  provider,
  locale,
}: {
  tools: ToolTrace[];
  provider?: string;
  locale: 'ar' | 'en';
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="w-full max-w-[85%] space-y-1.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex items-center gap-2 rounded-md border border-borderSubtle bg-surface px-3 py-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink"
      >
        <Wrench className="h-3 w-3 text-accent" />
        <span>
          {locale === 'ar'
            ? `تم تنفيذ ${tools.length} ${tools.length === 1 ? 'عملية' : 'عمليات'}`
            : `${tools.length} tool${tools.length > 1 ? 's' : ''} executed`}
        </span>
        {provider && <span className="font-en text-muted">· {provider}</span>}
        <ChevronDown
          className={`h-3 w-3 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="space-y-1.5 rounded-lg border border-borderSubtle bg-canvas/80 p-2.5 text-xs">
          {tools.map((tool, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 rounded-lg bg-surface/70 px-2.5 py-1.5"
            >
              {tool.ok ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldTech" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amberTech" />
              )}
              <div className="min-w-0">
                <div className="font-en text-[11px] font-semibold text-ink">{tool.name}</div>
                <div className="text-[11px] text-muted">{tool.summary}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AiAssistantPage() {
  const { locale } = useLocale();
  const queryClient = useQueryClient();

  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<LocalMsg[]>([]);

  const { data: history } = useQuery({
    queryKey: ['ai', 'conversations'],
    queryFn: mydayApi.ai.conversations,
  });

  const chatMutation = useMutation({
    mutationFn: (payload: { text: string; confirmAction?: boolean }) =>
      mydayApi.ai.chat({
        message: payload.text,
        conversationId,
        locale,
        confirmAction: payload.confirmAction,
      }),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-assistant`,
          role: 'ASSISTANT',
          content: res.reply,
          provider: res.providerUsed,
          tools: res.executedTools,
          pendingConfirmation: res.pendingConfirmation,
          warning: res.warning,
        },
      ]);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['nutrition'] });
      queryClient.invalidateQueries({ queryKey: ['hydration'] });
      queryClient.invalidateQueries({ queryKey: ['planner'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'AI request failed'),
  });

  const insightMutation = useMutation({
    mutationFn: mydayApi.ai.generateInsight,
    onSuccess: (res) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-insight`,
          role: 'ASSISTANT',
          content: res.summary,
          provider: 'analytics-engine',
        },
      ]);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const sendMessage = (text: string, confirmAction = false) => {
    const trimmed = text.trim();
    if (!trimmed || chatMutation.isPending) return;
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-user`, role: 'USER', content: trimmed },
    ]);
    setInput('');
    chatMutation.mutate({ text: trimmed, confirmAction });
  };

  const starterCards =
    locale === 'ar'
      ? [
          {
            title: 'ملخص اليوم المباشر',
            prompt: 'ملخص يومي دلوقتي',
            icon: <Activity className="h-4 w-4" />,
            tone: 'accent' as const,
          },
          {
            title: 'تسجيل وجبة بالكلام',
            prompt: 'أكلت 200 جرام فراخ و150 جرام رز',
            icon: <Utensils className="h-4 w-4" />,
            tone: 'emerald' as const,
          },
          {
            title: 'تسجيل شرب المياه',
            prompt: 'شربت 500 مل مياه',
            icon: <Droplets className="h-4 w-4" />,
            tone: 'cyan' as const,
          },
          {
            title: 'تحليل أداء الأسبوع',
            prompt: 'تقرير الأسبوع',
            icon: <BarChart3 className="h-4 w-4" />,
            tone: 'amber' as const,
          },
        ]
      : [
          {
            title: 'Live Daily Snapshot',
            prompt: 'Show my daily summary',
            icon: <Activity className="h-4 w-4" />,
            tone: 'accent' as const,
          },
          {
            title: 'Natural Meal Log',
            prompt: 'Ate 200g chicken and 150g rice',
            icon: <Utensils className="h-4 w-4" />,
            tone: 'emerald' as const,
          },
          {
            title: 'Quick Water Log',
            prompt: 'Log 500 ml water',
            icon: <Droplets className="h-4 w-4" />,
            tone: 'cyan' as const,
          },
          {
            title: 'Weekly Trend Report',
            prompt: 'Generate weekly report',
            icon: <BarChart3 className="h-4 w-4" />,
            tone: 'amber' as const,
          },
        ];

  const activeMessages: LocalMsg[] =
    messages.length > 0
      ? messages
      : (history?.[0]?.messages ?? []).map((m) => ({
          id: m.id,
          role: m.role === 'USER' ? 'USER' : 'ASSISTANT',
          content: m.content,
          tools: m.toolCallsJson,
        }));

  return (
    <div className="flex h-[calc(100dvh-10rem)] flex-col gap-3 md:h-[calc(100dvh-7.5rem)] md:gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="relative shrink-0">
            <img
              src="/avatar/sayed-bitmoji.jpg"
              alt="Be Coming Coach"
              className="h-10 w-10 rounded-md border border-borderSubtle object-cover sm:h-11 sm:w-11"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold sm:text-2xl">
              {locale === 'ar' ? (
                <>
                  المساعد الشخصي · <span dir="ltr">Be Coming</span>
                </>
              ) : (
                'Be Coming Assistant'
              )}
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              {locale === 'ar'
                ? 'ينفذ تسجيل الأكل والمياه والمهام مباشرة على بياناتك'
                : 'Logs meals, water, and tasks directly against your account data'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => insightMutation.mutate()}
            disabled={insightMutation.isPending}
            className="py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${insightMutation.isPending ? 'animate-spin' : ''}`} />
            {locale === 'ar' ? 'تحديث الملخص' : 'Update Summary'}
          </Button>
          <Badge variant="neutral">
            {locale === 'ar' ? 'مربوط بالبيانات' : 'Live Data'}
          </Badge>
        </div>
      </div>

      {/* Chat Stream */}
      <Card className="flex-1 space-y-4 overflow-y-auto">
        {activeMessages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-5 py-6">
            <div className="flex flex-col items-center text-center">
              <img
                src="/avatar/sayed-bitmoji.jpg"
                alt="Sayed Coach"
                className="h-16 w-16 rounded-lg border border-borderSubtle object-cover"
              />
              <p className="mx-auto mt-3 max-w-md text-sm text-muted">
                {locale === 'ar'
                  ? 'اختر إجراء سريع أو اكتب بالعربي أو الإنجليزي لتسجيل أكلك ومياهك ومهامك.'
                  : 'Choose a quick command or chat naturally to log meals, water, and tasks.'}
              </p>
            </div>
            <div className="grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
              {starterCards.map((card) => (
                <button
                  key={card.prompt}
                  onClick={() => sendMessage(card.prompt)}
                  className="flex items-center gap-3 rounded-md border border-borderSubtle bg-canvas p-3.5 text-start transition-colors hover:bg-elevated"
                >
                  <span className="text-accent">{card.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink">{card.title}</div>
                    <div className="truncate text-[11px] text-muted">{card.prompt}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-2 ${
              msg.role === 'USER' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`flex items-end gap-2 ${
                msg.role === 'USER' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              {msg.role === 'ASSISTANT' && (
                <img
                  src="/avatar/sayed-bitmoji.jpg"
                  alt="Coach"
                  className="h-8 w-8 shrink-0 rounded-md border border-borderSubtle object-cover"
                />
              )}
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'USER'
                    ? 'bg-accent text-white'
                    : 'border border-borderSubtle bg-canvas text-ink'
                }`}
              >
                {msg.content}
              </div>
            </div>

            {msg.pendingConfirmation && (
              <Button
                variant="danger"
                onClick={() => sendMessage(msg.pendingConfirmation!.promptToConfirm, true)}
                className="py-1.5 text-xs"
              >
                <Check className="h-3.5 w-3.5" />
                {msg.pendingConfirmation.label}
              </Button>
            )}

            {msg.tools && msg.tools.length > 0 && (
              <ToolTraceList tools={msg.tools} provider={msg.provider} locale={locale} />
            )}

            {msg.warning && (
              <div className="flex items-center gap-1.5 text-xs text-amberTech">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>{msg.warning}</span>
              </div>
            )}
          </div>
        ))}

        {chatMutation.isPending && (
          <div className="inline-flex items-center gap-2 rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-xs text-muted">
            <span>{locale === 'ar' ? 'جاري التحليل وتنفيذ العمليات...' : 'Processing...'}</span>
          </div>
        )}
      </Card>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            locale === 'ar'
              ? 'اكتب رسالتك هنا (مثلاً: أكلت 200 جرام فراخ و150 جرام رز)...'
              : 'Ask Be Coming AI or log meals, water, tasks...'
          }
          className="min-w-0 flex-1 rounded-lg border border-borderSubtle bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-accent sm:px-4 sm:py-3"
        />
        <Button
          type="submit"
          disabled={!input.trim() || chatMutation.isPending}
          className="shrink-0 px-4 sm:px-5"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
