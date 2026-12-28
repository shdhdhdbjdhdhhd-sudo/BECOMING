'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, PenLine, Plus, Search, Trash2, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { FoodDto } from '@myday/types';
import { mydayApi, normalizeSearchText } from '@/lib/api';
import { useLocale, useSelectedDate } from '@/components/providers';
import { Badge, Button, Card, SegmentedControl } from '@/components/ui';

export default function NutritionPage() {
  const { locale } = useLocale();
  const { selectedDate, isToday } = useSelectedDate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'database' | 'manual' | 'templates'>('database');
  const [search, setSearch] = useState('');
  const [mealName, setMealName] = useState(locale === 'ar' ? 'وجبة الغداء' : 'Lunch');
  const [selectedItems, setSelectedItems] = useState<
    Array<{ food: FoodDto; quantityGrams: number }>
  >([]);
  const [isRecipe, setIsRecipe] = useState(false);
  const [servings, setServings] = useState(1);

  // Direct manual meal / custom food state
  const [manualMealTitle, setManualMealTitle] = useState(
    locale === 'ar' ? 'سناك / أكلة خارجية' : 'Quick Meal',
  );
  const [manualFoodName, setManualFoodName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualGrams, setManualGrams] = useState('100');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [alsoSaveToCatalog, setAlsoSaveToCatalog] = useState(false);

  const { data: allFoods = [] } = useQuery({
    queryKey: ['foods'],
    queryFn: () => mydayApi.nutrition.searchFoods(''),
  });

  const foods = React.useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return allFoods;
    return allFoods.filter((f) =>
      normalizeSearchText(`${f.name} ${f.nameAr ?? ''} ${f.category}`).includes(q),
    );
  }, [allFoods, search]);

  const { data: daily } = useQuery({
    queryKey: ['nutrition', 'daily', selectedDate],
    queryFn: () => mydayApi.nutrition.daily(selectedDate),
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['nutrition', 'templates'],
    queryFn: mydayApi.nutrition.listTemplates,
  });

  const targetMealDate = isToday ? undefined : `${selectedDate}T12:00:00.000Z`;

  const logMealMutation = useMutation({
    mutationFn: () =>
      mydayApi.nutrition.logMeal({
        name: mealName,
        ...(targetMealDate ? { mealDate: targetMealDate } : {}),
        items: selectedItems.map((s) => ({
          foodId: s.food.id,
          quantityGrams: s.quantityGrams,
          preparation: 'COOKED',
        })),
      }),
    onSuccess: (res) => {
      if ('queued' in (res as Record<string, unknown>)) {
        toast.info(locale === 'ar' ? 'حُفظت الوجبة للمزامنة عند الاتصال' : 'Meal queued offline');
      } else {
        toast.success(locale === 'ar' ? 'تم تسجيل الوجبة وحساب السعرات' : 'Meal logged');
      }
      setSelectedItems([]);
      queryClient.invalidateQueries({ queryKey: ['nutrition'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed'),
  });

  const saveTemplateMutation = useMutation({
    mutationFn: () =>
      mydayApi.nutrition.createTemplate({
        name: mealName,
        isRecipe,
        servings: isRecipe ? Math.max(1, servings) : 1,
        items: selectedItems.map((s) => ({
          foodId: s.food.id,
          quantityGrams: s.quantityGrams,
          preparation: 'COOKED',
        })),
      }),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حفظها في الوجبات المتكررة / الوصفات' : 'Saved template');
      queryClient.invalidateQueries({ queryKey: ['nutrition', 'templates'] });
    },
  });

  const logTemplateMutation = useMutation({
    mutationFn: (id: string) => mydayApi.nutrition.logTemplate(id, selectedDate),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم تسجيل الوجبة المحفوظة بضغطة واحدة' : 'Logged template');
      queryClient.invalidateQueries({ queryKey: ['nutrition'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (id: string) => mydayApi.nutrition.deleteTemplate(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['nutrition', 'templates'] }),
  });

  const logManualMealMutation = useMutation({
    mutationFn: async () => {
      const totalCal = Math.max(0, Number(manualCalories) || 0);
      const grams = Math.max(1, Number(manualGrams) || 100);
      const totalP = Math.max(0, Number(manualProtein) || 0);
      const totalC = Math.max(0, Number(manualCarbs) || 0);
      const totalF = Math.max(0, Number(manualFat) || 0);

      const scale = 100 / grams;
      const calPer100 = Number((totalCal * scale).toFixed(2));
      const pPer100 = Number((totalP * scale).toFixed(2));
      const cPer100 = Number((totalC * scale).toFixed(2));
      const fPer100 = Number((totalF * scale).toFixed(2));

      if (alsoSaveToCatalog) {
        const createdFood = await mydayApi.nutrition.createFood({
          name: manualFoodName.trim(),
          nameAr: manualFoodName.trim(),
          category: 'Custom',
          calories: calPer100,
          protein: pPer100,
          carbs: cPer100,
          fat: fPer100,
          basisGrams: 100,
          defaultServingGrams: grams,
        });
        return mydayApi.nutrition.logMeal({
          name: manualMealTitle.trim() || manualFoodName.trim(),
          ...(targetMealDate ? { mealDate: targetMealDate } : {}),
          items: [
            {
              foodId: createdFood.id,
              quantityGrams: grams,
              preparation: 'COOKED',
            },
          ],
        });
      }

      return mydayApi.nutrition.logMeal({
        name: manualMealTitle.trim() || manualFoodName.trim(),
        ...(targetMealDate ? { mealDate: targetMealDate } : {}),
        items: [
          {
            customName: manualFoodName.trim(),
            quantityGrams: grams,
            preparation: 'COOKED',
            caloriesPer100g: calPer100,
            proteinPer100g: pPer100,
            carbsPer100g: cPer100,
            fatPer100g: fPer100,
          },
        ],
      });
    },
    onSuccess: () => {
      toast.success(
        locale === 'ar'
          ? 'تم تسجيل الأكلة اليدوية بنجاح'
          : 'Manual food logged',
      );
      setManualFoodName('');
      setManualCalories('');
      setManualProtein('');
      setManualCarbs('');
      setManualFat('');
      queryClient.invalidateQueries({ queryKey: ['nutrition'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      if (alsoSaveToCatalog) {
        queryClient.invalidateQueries({ queryKey: ['foods'] });
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Failed to log manual food'),
  });

  const deleteMealMutation = useMutation({
    mutationFn: (id: string) => mydayApi.nutrition.deleteMeal(id),
    onSuccess: () => {
      toast.success(locale === 'ar' ? 'تم حذف الوجبة' : 'Meal deleted');
      queryClient.invalidateQueries({ queryKey: ['nutrition'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const addFoodToDraft = (food: FoodDto) => {
    setSelectedItems((prev) => [...prev, { food, quantityGrams: food.defaultServingGrams || 100 }]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-en text-xs text-muted">{selectedDate}</p>
          <h1 className="text-xl font-bold sm:text-2xl">
            {locale === 'ar' ? 'التغذية وحساب السعرات' : 'Nutrition & Macro Tracker'}
          </h1>
          <p className="text-xs text-muted sm:text-sm">
            {locale === 'ar'
              ? 'اختر من قاعدة الأطعمة، أضف أكلة يدوية حرة، أو سجّل وجباتك المتكررة بضغطة'
              : 'Search food catalog, log freeform calories manually, or 1-click log saved templates'}
          </p>
        </div>
        {daily && (
          <div className="flex flex-wrap gap-2">
            <Badge variant="accent">
              <span className="font-en tabular-nums">{daily.totals.calories} kcal</span>
            </Badge>
            <Badge variant="emerald">
              <span className="font-en tabular-nums">P {daily.totals.protein}g</span>
            </Badge>
            <Badge variant="neutral">
              <span className="font-en tabular-nums">C {daily.totals.carbs}g</span>
            </Badge>
            <Badge variant="amber">
              <span className="font-en tabular-nums">F {daily.totals.fat}g</span>
            </Badge>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="space-y-4 lg:col-span-3">
          {/* 3-Tab Segmented Switcher with layoutId */}
          <SegmentedControl
            layoutId="nutrition-tabs"
            value={tab}
            onChange={setTab}
            options={[
              {
                value: 'database',
                label: locale === 'ar' ? 'الأطعمة' : 'Catalog',
                icon: <Search className="h-3.5 w-3.5" />,
              },
              {
                value: 'manual',
                label: locale === 'ar' ? 'أكلة حرة' : 'Manual',
                icon: <PenLine className="h-3.5 w-3.5" />,
              },
              {
                value: 'templates',
                label: locale === 'ar' ? 'جاهزة' : 'Templates',
                icon: <BookmarkPlus className="h-3.5 w-3.5" />,
              },
            ]}
          />

          {tab === 'database' && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    locale === 'ar'
                      ? 'ابحث عن أكل (فراخ، رز، بيض، عيش بلدي...)'
                      : 'Search foods (chicken, rice, eggs, tuna...)'
                  }
                  className="w-full rounded-lg border border-borderSubtle bg-canvas py-2.5 ps-10 pe-4 text-sm outline-none focus:border-accent"
                />
              </div>

              <div className="grid max-h-72 gap-2 overflow-y-auto pe-1 sm:grid-cols-2">
                {foods.map((food) => (
                  <button
                    key={food.id}
                    onClick={() => addFoodToDraft(food)}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-canvas/60 p-3 text-start transition hover:border-accent/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">
                        {locale === 'ar' && food.nameAr ? food.nameAr : food.name}
                      </div>
                      <div className="truncate font-en text-[11px] text-muted tabular-nums">
                        {food.calories} kcal · P {food.protein}g / {food.basisGrams}g
                      </div>
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-accent" />
                  </button>
                ))}
              </div>

              <div className="space-y-3 border-t border-borderSubtle pt-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <input
                    value={mealName}
                    onChange={(e) => setMealName(e.target.value)}
                    className="min-w-0 w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm outline-none focus:border-accent sm:min-w-[160px] sm:flex-1"
                    placeholder={locale === 'ar' ? 'اسم الوجبة' : 'Meal Name'}
                  />
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                    <Button
                      disabled={selectedItems.length === 0 || logMealMutation.isPending}
                      onClick={() => logMealMutation.mutate()}
                      className="text-xs sm:text-sm"
                    >
                      <Utensils className="h-4 w-4 shrink-0" />
                      <span className="truncate">{locale === 'ar' ? 'حفظ الوجبة' : 'Log Meal'}</span>
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={selectedItems.length === 0 || saveTemplateMutation.isPending}
                      onClick={() => saveTemplateMutation.mutate()}
                      title={locale === 'ar' ? 'حفظ كوجبة متكررة أو وصفة' : 'Save as reusable template'}
                      className="text-xs sm:text-sm"
                    >
                      <BookmarkPlus className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {locale === 'ar' ? 'حفظ كوجبة جاهزة' : 'Save Template'}
                      </span>
                    </Button>
                  </div>
                </div>

                {selectedItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isRecipe}
                        onChange={(e) => setIsRecipe(e.target.checked)}
                        className="accent-accent"
                      />
                      <span>
                        {locale === 'ar'
                          ? 'احفظ كوصفة مقسمة على حصص'
                          : 'Recipe split into servings'}
                      </span>
                    </label>
                    {isRecipe && (
                      <div className="flex items-center gap-2">
                        <span>{locale === 'ar' ? 'عدد الحصص:' : 'Servings:'}</span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={servings}
                          onChange={(e) => setServings(Number(e.target.value) || 1)}
                          className="w-16 rounded-lg border border-borderSubtle bg-canvas px-2 py-1 text-center font-en"
                        />
                      </div>
                    )}
                  </div>
                )}

                {selectedItems.map((item, idx) => (
                  <div
                    key={`${item.food.id}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-elevated/70 px-3 py-2 text-xs"
                  >
                    <span className="font-medium">
                      {locale === 'ar' && item.food.nameAr ? item.food.nameAr : item.food.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={3000}
                        value={item.quantityGrams}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setSelectedItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, quantityGrams: val } : x)),
                          );
                        }}
                        className="w-20 rounded-lg border border-borderSubtle bg-surface px-2 py-1 text-center font-en tabular-nums"
                      />
                      <span>g</span>
                      <button
                        onClick={() =>
                          setSelectedItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'manual' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                logManualMealMutation.mutate();
              }}
              className="space-y-4"
            >
              <p className="text-xs text-muted">
                {locale === 'ar'
                  ? 'أضف أي أكلة أو مشروب مش موجود في القائمة وحدد إجمالي سعراته مباشرة (والماكروز اختيارية).'
                  : 'Log any food or drink not in the catalog by entering total calories directly (macros optional).'}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    {locale === 'ar' ? 'اسم الأكلة / الصنف *' : 'Food / Item Name *'}
                  </label>
                  <input
                    required
                    value={manualFoodName}
                    onChange={(e) => setManualFoodName(e.target.value)}
                    placeholder={
                      locale === 'ar' ? 'مثلاً: ساندوتش شاورما أو نسكافيه' : 'e.g. Shawarma wrap'
                    }
                    className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2.5 text-sm outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    {locale === 'ar' ? 'تصنيف الوجبة' : 'Meal Label'}
                  </label>
                  <input
                    value={manualMealTitle}
                    onChange={(e) => setManualMealTitle(e.target.value)}
                    className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2.5 text-sm outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-accent">
                    {locale === 'ar' ? 'السعرات *' : 'Calories *'}
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    max={5000}
                    value={manualCalories}
                    onChange={(e) => setManualCalories(e.target.value)}
                    placeholder="350"
                    className="w-full rounded-lg border border-accent/40 bg-canvas px-3 py-2 text-sm font-en font-semibold tabular-nums outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    {locale === 'ar' ? 'الوزن (جم)' : 'Weight (g)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={manualGrams}
                    onChange={(e) => setManualGrams(e.target.value)}
                    className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    {locale === 'ar' ? 'بروتين (اختياري)' : 'Protein (g)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={manualProtein}
                    onChange={(e) => setManualProtein(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    {locale === 'ar' ? 'كارب (اختياري)' : 'Carbs (g)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={manualCarbs}
                    onChange={(e) => setManualCarbs(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    {locale === 'ar' ? 'دهون (اختياري)' : 'Fat (g)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={manualFat}
                    onChange={(e) => setManualFat(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-borderSubtle bg-canvas px-3 py-2 text-sm font-en tabular-nums outline-none focus:border-accent"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={alsoSaveToCatalog}
                  onChange={(e) => setAlsoSaveToCatalog(e.target.checked)}
                  className="h-4 w-4 rounded border-borderSubtle accent-accent"
                />
                <span>
                  {locale === 'ar'
                    ? 'احفظ الصنف ده في قائمة الأطعمة الدائمة كمان عشان استخدمه بعدين'
                    : 'Also save this item to my permanent food catalog'}
                </span>
              </label>

              <Button
                type="submit"
                disabled={
                  !manualFoodName.trim() ||
                  manualCalories === '' ||
                  logManualMealMutation.isPending
                }
                className="w-full py-2.5"
              >
                <Plus className="h-4 w-4" />
                {locale === 'ar' ? 'تسجيل الأكلة في هذا اليوم' : 'Log Manual Food'}
              </Button>
            </form>
          )}

          {tab === 'templates' && (
            <div className="space-y-3">
              <p className="text-xs text-muted">
                {locale === 'ar'
                  ? 'الوجبات المتكررة والوصفات المحفوظة — سجلها في يومك بضغطة واحدة.'
                  : 'Your saved frequent meals and multi-serving recipes — log in 1 click.'}
              </p>
              {templates.length === 0 ? (
                <p className="rounded-lg bg-elevated/50 p-4 text-center text-xs text-muted">
                  {locale === 'ar'
                    ? 'كوّن وجبة في تبويب "قائمة الأطعمة" واضغط "حفظ كـ Template" لتظهر هنا.'
                    : 'Build a meal in Catalog tab and click Save Template.'}
                </p>
              ) : (
                templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borderSubtle p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <span>{tpl.name}</span>
                        {tpl.isRecipe && (
                          <Badge variant="accent">
                            1/{tpl.servings} {locale === 'ar' ? 'حصة' : 'serving'}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 font-en text-xs text-muted tabular-nums">
                        {tpl.totalCalories} kcal · P {tpl.totalProtein}g · C {tpl.totalCarbs}g · F{' '}
                        {tpl.totalFat}g
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        onClick={() => logTemplateMutation.mutate(tpl.id)}
                        disabled={logTemplateMutation.isPending}
                        className="py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {locale === 'ar' ? 'تسجيل الآن' : 'Log Now'}
                      </Button>
                      <button
                        onClick={() => deleteTemplateMutation.mutate(tpl.id)}
                        className="p-1.5 text-muted hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        {/* Meals for Selected Date */}
        <div className="space-y-4 lg:col-span-2">
          <Card className="space-y-3">
            <h2 className="text-sm font-semibold">
              {locale === 'ar' ? `سجل وجبات (${selectedDate})` : `Meals (${selectedDate})`}
            </h2>
            <div className="space-y-2.5">
              {(daily?.meals ?? []).length === 0 && (
                <p className="text-xs text-muted">
                  {locale === 'ar' ? 'لا توجد وجبات مسجلة في هذا اليوم.' : 'No meals logged on this date.'}
                </p>
              )}
              {(daily?.meals ?? []).map((meal) => (
                <div key={meal.id} className="rounded-lg border border-borderSubtle p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{meal.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-en text-xs font-bold text-accent tabular-nums">
                        {meal.totalCalories} kcal
                      </span>
                      <button
                        onClick={() => deleteMealMutation.mutate(meal.id)}
                        className="text-muted hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 space-y-0.5 text-xs text-muted">
                    {meal.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>
                          {item.foodName} ({item.quantityGrams}g)
                        </span>
                        <span className="font-en tabular-nums">
                          {item.calories} kcal · {item.protein}g P
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
