# Be Coming — Production Deployment Guide (100% Free, Zero Card)

## 1. Database (Supabase PostgreSQL)
1. Use Supabase **Transaction Pooler** (`:6543?pgbouncer=true`) for `DATABASE_URL` and **Session/Direct** (`:5432`) for `DIRECT_URL`.
2. Execute [supabase_rls.sql](../apps/api/prisma/supabase_rls.sql) in Supabase SQL Editor (`public` tables).
3. Rotate the Supabase database password before going live if it was shared during local setup.

## 2. Backend (`apps/api` on Vercel — Serverless, Zero Credit Card)
1. Import `shdhdhdbjdhdhhd-sudo/BECOMING` in Vercel.
2. Set **Root Directory** to `apps/api` (Vercel automatically reads [apps/api/vercel.json](../apps/api/vercel.json) and [apps/api/api/index.js](../apps/api/api/index.js)).
3. Add Environment Variables:
   - `NODE_ENV=production`
   - `ENABLE_DEMO_LOGIN=false`
   - `DATABASE_URL` & `DIRECT_URL`
   - `JWT_SECRET` *(random >= 24-char secret)*
   - `CORS_ORIGIN=https://your-becoming-web.vercel.app`
   - `APP_URL=https://your-becoming-web.vercel.app`
   - Optional: `GEMINI_API_KEY` or `OPENAI_API_KEY`, `VAPID_*`, `SMTP_*`, `CRON_SECRET`
4. Deploy and verify `https://<api-project>.vercel.app/v1/health`.

*(Alternative persistent Docker server: [apps/api/Dockerfile](../apps/api/Dockerfile) works directly on Railway/Render.)*

## 3. Frontend PWA (`apps/web` on Vercel)
1. Import the same GitHub repository as a second Vercel project.
2. Set **Root Directory** to `apps/web` (uses [apps/web/vercel.json](../apps/web/vercel.json)).
3. Add Environment Variable **before building**:
   - `NEXT_PUBLIC_API_URL=https://<api-project>.vercel.app/v1`
4. Deploy, then update `CORS_ORIGIN` & `APP_URL` in the `apps/api` Vercel project with your final frontend URL and Redeploy `apps/api`.
5. Open on Android Chrome -> **Add to Home screen / Install Be Coming**.
