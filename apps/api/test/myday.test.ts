import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateBodyMetrics } from '@myday/types';
import { hashPassword, hashResetToken, verifyPassword } from '../src/modules/auth/auth.module';
import { computeGoalPercentage } from '../src/modules/goals/goals.module';
import { detectSafetyWarning } from '../src/modules/ai/ai.types';
import { checkRateLimit } from '../src/common/rate-limiter';

test('Mifflin-St Jeor BMR & anti-starvation floor for baseline', () => {
  const res = calculateBodyMetrics({
    weightKg: 143,
    heightCm: 172,
    ageYears: 22,
    sex: 'MALE',
  });

  assert.equal(res.bmr, 2400);
  assert.equal(res.bmi, 48.3);
  assert.equal(res.minimumSafeCalories, 1500);
  assert.ok(res.recommendedCalories >= 1500);
  assert.ok(res.macros.proteinGrams >= 130);
});

test('Anti-starvation floor prevents unsafe low calorie prescription', () => {
  const res = calculateBodyMetrics({
    weightKg: 60,
    heightCm: 165,
    ageYears: 30,
    sex: 'MALE',
    deficitKcal: 2000,
  });

  assert.equal(res.recommendedCalories, 1500);
});

test('Password hashing and verification round-trip', () => {
  const hash = hashPassword('MyDayStrongPass123!');
  assert.equal(verifyPassword('MyDayStrongPass123!', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
});

test('AI safety guardrails catch under-eating and exertion symptoms', () => {
  const underEating = detectSafetyWarning('ملخص اليوم', 500, 'ar');
  assert.ok(underEating && underEating.includes('1,200'));

  const exertion = detectSafetyWarning('I feel chest pain and dizzy when jogging', 2000, 'en');
  assert.ok(exertion && exertion.toLowerCase().includes('physician'));
});

test('Sliding-window rate limiter blocks flood bursts cleanly', () => {
  const id = `flood-test-${Date.now()}`;
  let blocked = 0;
  for (let i = 0; i < 30; i++) {
    const res = checkRateLimit(id, { limit: 10, windowSeconds: 60 });
    if (!res.success) blocked++;
  }
  assert.equal(blocked, 20);
});

test('Static security audit: in-memory access token and role escalation shield', () => {
  const apiClientSrc = fs.readFileSync(
    path.resolve(__dirname, '../../web/src/lib/api.ts'),
    'utf8',
  );
  assert.ok(!apiClientSrc.includes("localStorage.setItem('myday_access_token'"));
  assert.ok(apiClientSrc.includes('inMemoryAccessToken'));

  const profileSrc = fs.readFileSync(
    path.resolve(__dirname, '../src/modules/profile/profile.module.ts'),
    'utf8',
  );
  assert.ok(profileSrc.includes('role: _role'));
  assert.ok(profileSrc.includes('tokenVersion: _tv'));
});

test('Password reset token hashing is deterministic SHA-256 and never raw', () => {
  const raw = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4';
  const digest = hashResetToken(raw);
  assert.equal(digest.length, 64);
  assert.notEqual(digest, raw);
  assert.equal(hashResetToken(raw), digest);
});

test('Goal percentage supports both upward and downward (weight-loss) targets cleanly', () => {
  assert.equal(
    computeGoalPercentage({ startValue: 143, currentValue: 121.5, targetValue: 100 }),
    50,
  );
  assert.equal(
    computeGoalPercentage({ startValue: 0, currentValue: 6, targetValue: 12 }),
    50,
  );
  assert.equal(
    computeGoalPercentage({ startValue: 143, currentValue: 150, targetValue: 100 }),
    0,
  );
});
