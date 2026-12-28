'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Camera,
  Footprints,
  Moon,
  Scale,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ProgressPhotoDto } from '@myday/types';
import { mydayApi } from '@/lib/api';
import { useLocale, useSelectedDate } from '@/components/providers';
import { Badge, Button, Card, PortalModal } from '@/components/ui';

const WeightAreaChart = dynamic(
  () => import('@/components/charts').then((m) => m.WeightAreaChart),
  { ssr: false, loading: () => <div className="h-48 w-full animate-pulse rounded-lg bg-elevated" /> },
);

function resizeImageToJpegDataUrl(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function parseSamsungExportText(raw: string): Array<{
  externalRecordId: string;
  source: 'SAMSUNG_HEALTH' | 'IMPORT';
  recordedAt: string;
  steps: number;
  distanceMeters: number;
  activeCalories: number;
  sleepMinutes?: number;
}> {
  const trimmed = raw.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : parsed.records || [];
    return arr.slice(0, 200).map((row: Record<string, unknown>, idx: number) => ({
      externalRecordId: String(row.externalRecordId || row.id || `import-json-${idx}-${row.date || row.recordedAt || ''}`),
      source: 'SAMSUNG_HEALTH' as const,
      recordedAt: new Date(String(row.recordedAt || row.date || new Date().toISOString())).toISOString(),
      steps: Math.max(0, Math.round(Number(row.steps || row.count || 0))),
      distanceMeters: Math.max(0, Number(row.distanceMeters || row.distance || 0)),
      activeCalories: Math.max(0, Number(row.activeCalories || row.calorie || 0)),
      sleepMinutes: row.sleepMinutes ? Math.round(Number(row.sleepMinutes)) : undefined,
    }));
  }

  // CSV parser (supports headers: date/recordedAt, steps/count, distance, calories, sleepMinutes)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
  if (lines.length < 2) return [];
  const headerIdx = lines.findIndex((l) => /step|count|date|day_time/i.test(l));
  if (headerIdx === -1) return [];
  const headers = lines[headerIdx].split(',').map((h) => h.trim().toLowerCase());
  const rows = lines.slice(headerIdx + 1);

  return rows
    .slice(0, 200)
    .map((line, idx) => {
      const cols = line.split(',').map((c) => c.trim());
      const get = (keys: string[]) => {
        const i = headers.findIndex((h) => keys.some((k) => h.includes(k)));
        return i >= 0 ? cols[i] : undefined;
      };
      const dateRaw = get(['date', 'day_time', 'recorded']) || new Date().toISOString();
      const dateParsed = new Date(dateRaw);
      const iso = Number.isNaN(dateParsed.getTime()) ? new Date().toISOString() : dateParsed.toISOString();
      const stepsVal = Math.max(0, Math.round(Number(get(['step', 'count']) || 0)));
      const distVal = Math.max(0, Number(get(['distance']) || 0));
      const calVal = Math.max(0, Number(get(['calor']) || 0));
      const sleepVal = get(['sleep']);
      return {
        externalRecordId: `csv-${iso.slice(0, 10)}-${stepsVal}-${idx}`,
        source: 'IMPORT' as const,
        recordedAt: iso,
        steps: stepsVal,
        distanceMeters: distVal,
        activeCalories: calVal,
        sleepMinutes: sleepVal ? Math.round(Number(sleepVal)) : undefined,
      };
    })
    .filter((r) => r.steps > 0 || r.activeCalories > 0 || (r.sleepMinutes ?? 0) > 0);
}

export default function HealthPage() {
  const { t, locale } = useLocale();
  const { selectedDate, isToday } = useSelectedDate();
  const queryClient = useQueryClient();

  const [weightKg, setWeightKg] = useState('142.8');
  const [waistCm, setWaistCm] = useState('');
  const [steps, setSteps] = useState('6500');
  const [sleepHours, setSleepHours] = useState('7');
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<ProgressPhotoDto | null>(null);

  const { data: weights } = useQuery({
    queryKey: ['health', 'weights'],
    queryFn: mydayApi.health.weights,
  });

  const { data: activity } = useQuery({
    queryKey: ['health', 'activity', selectedDate],
    queryFn: () => mydayApi.health.activityDaily(selectedDate),
  });

  const { data: photos = [] } = useQuery({
    queryKey: ['health', 'photos'],
    queryFn: mydayApi.health.photos,
  });

  const logWeightMutation = useMutation({
    mutationFn: () =>
      mydayApi.health.logWeight({
        weightKg: Number(weightKg),
        waistCm: waistCm ? Number(waistCm) : undefined,
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تسجيل الوزن' : 'Weight logged');
      queryClient.invalidateQueries({ queryKey: ['health'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const logActivityMutation = useMutation({
    mutationFn: () =>
      mydayApi.health.logActivity({
        steps: Number(steps) || 0,
        sleepMinutes: Math.round((Number(sleepHours) || 0) * 60),
        ...(isToday ? {} : { recordedAt: `${selectedDate}T12:00:00.000Z` }),
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تسجيل النشاط والنوم' : 'Activity & sleep logged');
      queryClient.invalidateQueries({ queryKey: ['health'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteWeightMutation = useMutation({
    mutationFn: (id: string) => mydayApi.health.deleteWeight(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['health'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (id: string) => mydayApi.health.deletePhoto(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['health', 'photos'] }),
  });

  const syncSimulationMutation = useMutation({
    mutationFn: (records?: ReturnType<typeof parseSamsungExportText>) =>
      mydayApi.health.syncHealthConnect({
        deviceName: records ? 'Samsung Health File Import' : 'Samsung Galaxy (Health Connect Test)',
        records:
          records && records.length > 0
            ? records
            : [
                {
                  externalRecordId: `hc-${new Date().toISOString().slice(0, 13)}`,
                  source: 'SAMSUNG_HEALTH',
                  recordedAt: new Date().toISOString(),
                  steps: 2450,
                  distanceMeters: 1810,
                  activeCalories: 110,
                },
              ],
      }),
    onSuccess: (res) => {
      toast.success(
        locale === 'ar'
          ? `تمت المزامنة: أُضيف ${res.recordsInserted} وتخطي ${res.recordsSkipped} مكرر`
          : `Synced: ${res.recordsInserted} inserted, ${res.recordsSkipped} deduplicated`,
      );
      queryClient.invalidateQueries({ queryKey: ['health'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Sync failed'),
  });

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const records = parseSamsungExportText(text);
      if (records.length === 0) {
        toast.error(
          locale === 'ar'
            ? 'لم يُعثر على أعمدة خطوات صالحة داخل الملف (يدعم CSV و JSON).'
            : 'No valid step/activity rows found in CSV/JSON.',
        );
        return;
      }
      syncSimulationMutation.mutate(records);
    } catch {
      toast.error(locale === 'ar' ? 'تعذر قراءة الملف' : 'Could not parse file');
    } finally {
      e.target.value = '';
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeImageToJpegDataUrl(file);
      await mydayApi.health.addPhoto({
        imageUrl: dataUrl,
        weightKg: Number(weightKg) || undefined,
        caption: photoCaption.trim() || undefined,
      });
      toast.success(locale === 'ar' ? 'تم حفظ صورة التقدم' : 'Progress photo saved');
      setPhotoCaption('');
      queryClient.invalidateQueries({ queryKey: ['health', 'photos'] });
    } catch {
      toast.error(locale === 'ar' ? 'تعذر رفع الصورة' : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const chartData = (weights?.logs ?? []).map((w) => ({
    date: w.measuredAt.slice(5, 10),
    weight: w.weightKg,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="font-en text-xs text-muted">{selectedDate}</p>
        <h1 className="text-xl font-bold sm:text-2xl">
          {locale === 'ar' ? 'الصحة، الوزن، والنشاط' : 'Health, Weight & Activity'}
        </h1>
        <p className="text-xs text-muted sm:text-sm">
          {locale === 'ar'
            ? 'متابعة متوسط الوزن الأسبوعي، صور التقدم، الخطوات، النوم، واستيراد Samsung Health'
            : 'Track rolling weight average, progress photos, steps, sleep, and Samsung Health import'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Scale className="h-4 w-4 text-accent" />
              {t.logWeight}
            </h2>
            <Badge variant="emerald">
              <span className="font-en tabular-nums">
                7d Avg: {weights?.rolling7DayAvgKg ?? 0} kg
              </span>
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}
              </label>
              <input
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">
                {locale === 'ar' ? 'محيط الخصر (سم - اختياري)' : 'Waist (cm, optional)'}
              </label>
              <input
                type="number"
                step="0.5"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
                className="w-full rounded-md border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums"
              />
            </div>
          </div>
          <Button
            onClick={() => logWeightMutation.mutate()}
            disabled={logWeightMutation.isPending}
            className="w-full"
          >
            {t.logWeight}
          </Button>

          <div className="pt-2">
            <WeightAreaChart data={chartData} color="#10B981" fillId="healthWeightFill" />
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Footprints className="h-4 w-4 text-emeraldTech" />
              {t.logSteps} & {t.sleep}
            </h2>
            <Badge variant="neutral">
              <span className="font-en tabular-nums">
                {activity?.totals.steps.toLocaleString() ?? 0}{' '}
                {locale === 'ar' ? 'خطوة' : 'steps'}
              </span>
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-muted">{t.steps}</label>
              <input
                type="number"
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs text-muted">
                <Moon className="h-3 w-3" /> {t.sleep} ({locale === 'ar' ? 'ساعات' : 'hours'})
              </label>
              <input
                type="number"
                step="0.5"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums"
              />
            </div>
          </div>
          <Button
            variant="secondary"
            onClick={() => logActivityMutation.mutate()}
            disabled={logActivityMutation.isPending}
            className="w-full"
          >
            <Activity className="h-4 w-4" />
            {locale === 'ar' ? 'تسجيل النشاط والنوم' : 'Log Activity & Sleep'}
          </Button>

          {/* Samsung Health Bridge + CSV/JSON Upload */}
          <div className="space-y-3 rounded-md border border-borderSubtle bg-elevated p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Smartphone className="h-4 w-4 text-accent" />
              {t.samsungTitle}
            </div>
            <p className="text-xs leading-relaxed text-muted">{t.samsungDesc}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-borderSubtle bg-surface px-3 py-2 text-xs font-medium hover:bg-canvas">
                <Upload className="h-3.5 w-3.5 text-accent" />
                <span>{locale === 'ar' ? 'استيراد ملف CSV / JSON' : 'Import CSV / JSON'}</span>
                <input type="file" accept=".csv,.json,.txt" onChange={handleFileImport} className="hidden" />
              </label>
              <Button
                variant="secondary"
                onClick={() => syncSimulationMutation.mutate(undefined)}
                disabled={syncSimulationMutation.isPending}
                className="w-full text-xs"
              >
                {t.simulateSync}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Progress Photos Timeline */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Camera className="h-4 w-4 text-accent" />
              {locale === 'ar' ? 'صور التقدم الجسدي (Progress Photos)' : 'Body Progress Photos'}
            </h2>
            <p className="text-xs text-muted">
              {locale === 'ar'
                ? 'احتفظ بصور تطورك مع الوزن للمقارنة الشهرية بأمان داخل حسابك'
                : 'Store compressed milestone photos tagged with current weight'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              placeholder={locale === 'ar' ? 'ملاحظة الصورة (اختياري)' : 'Caption (optional)'}
              className="rounded-lg border border-borderSubtle bg-canvas px-3 py-1.5 text-xs"
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90">
              <Camera className="h-3.5 w-3.5" />
              <span>
                {uploadingPhoto
                  ? locale === 'ar'
                    ? 'جاري الرفع...'
                    : 'Uploading...'
                  : locale === 'ar'
                    ? 'إضافة صورة تقدم'
                    : 'Upload Photo'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {photos.length === 0 ? (
          <p className="rounded-lg bg-elevated/50 p-4 text-center text-xs text-muted">
            {locale === 'ar'
              ? 'لا توجد صور تقدم بعد. ارفع أول صورة لمتابعة التغيير الشكلي بجانب الميزان.'
              : 'No progress photos yet. Upload your first baseline photo above.'}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="group relative overflow-hidden rounded-lg border border-borderSubtle bg-canvas"
              >
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  onContextMenu={(e) => e.preventDefault()}
                  className="block w-full cursor-pointer overflow-hidden"
                >
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption || 'Progress'}
                    draggable={false}
                    className="h-48 w-full select-none object-cover"
                  />
                </button>
                <div className="flex items-center justify-between p-2.5 text-xs">
                  <div>
                    <div className="font-en font-bold tabular-nums">
                      {photo.weightKg ? `${photo.weightKg} kg` : photo.takenAt.slice(0, 10)}
                    </div>
                    <div className="text-muted">
                      {photo.caption || photo.takenAt.slice(0, 10)}
                    </div>
                  </div>
                  <button
                    onClick={() => deletePhotoMutation.mutate(photo.id)}
                    className="text-muted hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Weight History Table */}
      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">
          {locale === 'ar' ? 'سجل قراءات الوزن' : 'Recent Weight Measurements'}
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {(weights?.logs ?? [])
            .slice()
            .reverse()
            .map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-lg bg-elevated/60 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-en font-bold tabular-nums">{w.weightKg} kg</div>
                  <div className="text-muted">
                    {w.measuredAt.slice(0, 10)} · {w.source}
                  </div>
                </div>
                <button
                  onClick={() => deleteWeightMutation.mutate(w.id)}
                  className="text-muted hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
        </div>
      </Card>
      {/* Privacy-Protected Progress Photo Lightbox (Portal z-[99999]) */}
      <PortalModal
        isOpen={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        maxWidthClass="max-w-2xl"
      >
        {lightboxPhoto && (
          <div className="space-y-3" onContextMenu={(e) => e.preventDefault()}>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-en text-sm font-bold">
                  {lightboxPhoto.weightKg ? `${lightboxPhoto.weightKg} kg` : 'Progress Photo'}
                </div>
                <div className="text-xs text-muted">
                  {lightboxPhoto.takenAt.slice(0, 10)}
                  {lightboxPhoto.caption ? ` · ${lightboxPhoto.caption}` : ''}
                </div>
              </div>
              <button
                onClick={() => setLightboxPhoto(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-muted hover:bg-elevated"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-hidden rounded-lg bg-black/90">
              <img
                src={lightboxPhoto.imageUrl}
                alt={lightboxPhoto.caption || 'Progress preview'}
                draggable={false}
                className="pointer-events-none mx-auto max-h-[70vh] select-none object-contain"
              />
            </div>
          </div>
        )}
      </PortalModal>
    </div>
  );
}
