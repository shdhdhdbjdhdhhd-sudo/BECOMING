# Be Coming API Specification (`/v1`)

Swagger OpenAPI UI is served automatically at `/docs` when `apps/api` is running.

## Endpoints

- `POST /v1/auth/register` — Register new user
- `POST /v1/auth/login` — Sign in and receive JWT
- `POST /v1/auth/demo` — Sign in as seeded `sayed@myday.local`
- `GET /v1/auth/me` — Current authenticated user
- `GET /v1/dashboard/today` — Aggregated daily KPIs, macros, hydration, steps, weight trend, completion score
- `GET /v1/profile` / `PATCH /v1/profile` — Profile + Mifflin-St Jeor BMR/TDEE/BMI metrics
- `GET /v1/profile/export` — Export all user data as JSON
- `DELETE /v1/profile/logs` — Clear personal activity/nutrition logs
- `GET /v1/foods/search?q=` / `POST /v1/foods` — Food catalog search & creation
- `GET /v1/nutrition/daily` / `POST /v1/meals` / `DELETE /v1/meals/:id` — Server-computed meal logging
- `GET /v1/water-logs` / `POST /v1/water-logs` / `DELETE /v1/water-logs/:id` — Hydration tracking
- `GET /v1/weight-logs` / `POST /v1/weight-logs` / `DELETE /v1/weight-logs/:id` — Weight & 7-day rolling avg
- `GET /v1/activity/daily` / `POST /v1/activity-logs` — Steps, distance, active calories, sleep
- `POST /v1/integrations/health-connect/sync` — Deduplicated Samsung Health / Health Connect sync endpoint
- `GET /v1/tasks` / `POST /v1/tasks` / `PATCH /v1/tasks/:id` / `DELETE /v1/tasks/:id` — To-Do CRUD
- `GET /v1/habits` / `POST /v1/habits` / `POST /v1/habits/:id/toggle` — Daily habit streaks
- `GET /v1/goals` / `POST /v1/goals` / `PATCH /v1/goals/milestones/:milestoneId/toggle` — Goals & milestones
- `POST /v1/ai/chat` / `GET /v1/ai/conversations` / `GET /v1/ai/insights` — Tool-calling AI assistant

