# Be Coming — Personal Health & Productivity Operating System

> **Your life. Your data. Your progress.**
> Full-Stack Monorepo (`Turborepo` + `pnpm` + `Next.js 15 PWA` + `NestJS 11` + `Prisma` + `PostgreSQL`)

## Quick Start

1. Configure environment variables:
   ```powershell
   copy .env.example .env
   copy .env.example apps\api\.env
   ```
   Update `DATABASE_URL` in `.env` and `apps/api/.env` with your local PostgreSQL credentials.

2. Generate Prisma client, push schema, and seed Sayed's initial profile & verified Egyptian food database:
   ```powershell
   pnpm db:generate
   pnpm db:push
   pnpm db:seed
   ```

3. Run both the NestJS API (`:4000`) and Next.js PWA (`:3000`):
   ```powershell
   pnpm dev
   ```

4. Open [http://localhost:3100](http://localhost:3100) and click **Quick Enter as Sayed's Seeded Profile** (`sayed@myday.local`), or inspect Swagger API docs at [http://localhost:4100/docs](http://localhost:4100/docs).

## AI Configuration

The AI orchestrator (`apps/api/src/modules/ai`) is provider-agnostic:
- Set `GEMINI_API_KEY` (with `AI_PROVIDER="auto"` or `"gemini"`) for Gemini tool calling.
- Set `OPENAI_API_KEY` (with `AI_PROVIDER="auto"` or `"openai"`) for OpenAI tool calling.
- Without external API keys, it runs the **Local Orchestrator** which parses Arabic & English intents and executes real Prisma-backed tools (`log_water`, `log_food`, `create_task`, `get_daily_summary`, `generate_weekly_report`).

