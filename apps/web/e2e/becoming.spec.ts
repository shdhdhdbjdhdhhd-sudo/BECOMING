import { expect, test } from '@playwright/test';

test.describe('Be Coming End-to-End Critical Flows', () => {
  const uniqueId = Date.now();
  const testEmail = `e2e-${uniqueId}@becoming.test`;
  const initialPassword = 'BeComingE2E!123';
  const resetPassword = 'BeComingReset!456';

  test('Register -> Companion -> Forgot/Reset Password -> Nutrition -> Health Steps -> AI Chat -> Delete Account', async ({
    page,
  }) => {
    // 1. Register a real user through AuthGate
    await page.goto('/');
    await page.getByRole('button', { name: /حساب جديد|Create Account/i }).click();

    await page.getByPlaceholder(/الاسم الكامل|Your name/i).fill('E2E Test Runner');
    await page.getByPlaceholder('you@example.com').fill(testEmail);
    await page.getByPlaceholder(/8 أحرف|At least 8 characters/i).fill(initialPassword);
    await page.locator('form button[type="submit"]').click();

    // Dashboard & Bitmoji Companion should appear
    await expect(page.locator('img[src*="/avatar/sayed-"]')).toBeVisible();

    // 2. Test Forgot Password -> Reset Password flow
    await page.getByRole('button', { name: /تسجيل الخروج|Sign Out/i }).first().click();
    await expect(page.getByRole('button', { name: /نسيت كلمة المرور|Forgot password/i })).toBeVisible();

    await page.getByRole('button', { name: /نسيت كلمة المرور|Forgot password/i }).click();
    await page.getByPlaceholder('you@example.com').fill(testEmail);
    await page.locator('form button[type="submit"]').click();

    // Local dev mode auto-fills resetToken & moves to reset view
    await expect(page.getByPlaceholder('Paste reset token')).not.toHaveValue('');
    await page.getByPlaceholder(/8 أحرف|At least 8 characters/i).fill(resetPassword);
    await page.locator('form button[type="submit"]').click();

    // Back inside dashboard after password reset
    await expect(page.locator('img[src*="/avatar/sayed-"]')).toBeVisible();

    // 3. Nutrition Meal Logging
    await page.goto('/nutrition');
    await expect(page.locator('h1')).toContainText(/التغذية|Nutrition/);
    // Select first catalog food item
    await page.locator('button:has-text("kcal")').first().click();
    await page.getByRole('button', { name: /حفظ الوجبة|Log Meal/i }).click();
    await expect(page.getByText(/تم تسجيل الوجبة|Meal logged/i).first()).toBeVisible();

    // 4. Health Steps & Weight Logging
    await page.goto('/health');
    await expect(page.locator('h1')).toContainText(/الصحة|Health/);
    await page.getByRole('button', { name: /تسجيل وزن|Log Weight/i }).click();
    await expect(page.getByText(/تم تسجيل الوزن|Weight logged/i).first()).toBeVisible();

    await page.getByRole('button', { name: /تسجيل النشاط والنوم|Log Activity & Sleep/i }).click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /تم تسجيل النشاط|Activity & sleep logged/i }).first()).toBeVisible();

    // 5. AI Assistant Chat + Tool Trace
    await page.goto('/ai');
    await expect(page.locator('h1')).toContainText(/المساعد|AI/);
    await page
      .getByPlaceholder(/اكتب رسالتك هنا|Ask Be Coming AI/i)
      .fill('أضف مهمة: E2E Check Hydration');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText(/تم تنفيذ \d+ عملية|1 tool executed/i)).toBeVisible();

    // 5.5 Habits & Journal + Money + Goals & Checklists
    await page.goto('/habits');
    await expect(page.locator('h1')).toContainText(/العادات|Weekly Habits/);
    await expect(page.getByText(/شرب احتياج المياه|Water/i).first()).toBeVisible();
    const habitInput = page.getByPlaceholder(/أضف عادة جديدة|Add custom habit/i);
    await habitInput.fill('Read 10 pages');
    await expect(habitInput).toHaveValue('Read 10 pages');
    const addHabitBtn = page.getByRole('button', { name: /^إضافة$|^Add$/i });
    await expect(addHabitBtn).toBeEnabled();
    await addHabitBtn.click();
    await expect(page.getByText('Read 10 pages')).toBeVisible();
    await page.locator('#journal-note').fill('Great focused day!');
    await page.getByRole('button', { name: /حفظ اليوميات|Save Journal/i }).click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /تم حفظ يوميات|Saved journal/i }).first()).toBeVisible();

    await page.goto('/money');
    await expect(page.locator('h1')).toContainText(/المصاريف|Money/);
    await page.getByPlaceholder('150').fill('120');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /تم تسجيل العملية|Transaction logged/i }).first()).toBeVisible();

    await page.goto('/planner');
    await expect(page.locator('h1')).toContainText(/الأهداف|Goals/);
    await page.getByPlaceholder(/أضف هدف جديد|New goal/i).fill('Read 10 Books');
    await page.getByRole('button', { name: /إضافة هدف|Add Goal/i }).click();
    await expect(page.getByText('Read 10 Books')).toBeVisible();
    await page.getByPlaceholder(/اسم المكان|Place you want/i).fill('Alexandria Corniche');
    await page.getByRole('button', { name: /^إضافة$|^Add$/i }).click();
    await expect(page.getByText('Alexandria Corniche')).toBeVisible();

    // 5.8 Check Mobile Viewport (390x844) while authenticated + no horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('main')).toBeVisible();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(hasOverflow).toBe(false);
    await page.setViewportSize({ width: 1280, height: 800 });

    // 6. Verify Web Push Settings UI & clean up test user via Settings -> Delete Account
    await page.goto('/settings');
    await expect(page.locator('h1')).toContainText(/الملف الشخصي|Profile/);
    await expect(page.getByText(/Web Push/i).first()).toBeVisible();
    await page
      .getByPlaceholder(/كلمة المرور لحذف الحساب|Password to delete account/i)
      .fill(resetPassword);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.getByRole('button', { name: /حذف الحساب نهائياً|Delete Account/i }).click();

    // Should return to AuthGate cleanly
    await expect(page.getByRole('button', { name: /نسيت كلمة المرور|Forgot password/i })).toBeVisible();

    // 7. Verify Privacy Policy page and branded 404 page
    await page.goto('/privacy');
    await expect(page.locator('h1')).toContainText(/سياسة الخصوصية|Privacy/i);

    await page.goto('/non-existent-route-audit-check');
    await expect(page.locator('text=404')).toBeVisible();
    await expect(page.getByRole('link', { name: /العودة للرئيسية|Back to Dashboard/i })).toBeVisible();
  });
});
