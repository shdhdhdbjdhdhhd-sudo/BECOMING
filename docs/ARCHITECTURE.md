# Be Coming — Personal Operating System Architecture

## Overview
Be Coming is a Modular Monolith built inside a `pnpm` + `Turborepo` workspace:

- **`apps/web`**: Next.js App Router PWA (`React 19`, `Tailwind CSS`, `Framer Motion`, `Recharts`, `TanStack Query`, `next-themes`, `Serwist/SW`) with Modern Tech Minimal Light & Dark themes and bilingual `ar` (RTL) / `en` (LTR) support using `IBM Plex Sans Arabic` and `Plus Jakarta Sans`.
- **`apps/api`**: NestJS 11 REST + OpenAPI backend partitioned into independent domain modules (`auth`, `profile`, `dashboard`, `nutrition`, `hydration`, `health`, `productivity`, `goals`, `ai`, `export`) backed by PostgreSQL + Prisma ORM.
- **`packages/types`**: Single-source-of-truth TypeScript DTOs and pure Mifflin-St Jeor BMR/TDEE/macro math.
- **`packages/validators`**: Shared Zod schemas used by both NestJS request validation and frontend forms.

## Health Connect / Samsung Health Ready Contract
Browsers cannot access Android Health Connect directly. The backend exposes `POST /v1/integrations/health-connect/sync` with `@@unique([userId, source, externalRecordId])` deduplication and `HealthSyncLog` auditing so a future Kotlin Android companion app can push steps, sleep, and weight records with zero core schema rewrites.

## AI Orchestrator Guardrails
The AI module operates via an adapter interface (`GeminiAdapter`, `OpenAiAdapter`, `LocalFallbackAdapter`) and executes verified backend tools rather than inventing nutritional math. Medical & safety guardrails enforce:
1. No medical diagnosis of heart rate, breathlessness, or sleep metrics.
2. Under-eating detection warning when daily calories fall below safe thresholds.

