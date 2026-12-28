# 👑 الدليل القيادي الأعلى لتطوير مشاريع الـ Full-Stack الاحترافية بالذكاء الاصطناعي
# The Master Full-Stack AI Directive & Execution Bible

> **عن هذا الدليل:**
> هذا هو **"الملف الحاسم" (The Master Directive)**. يجمع خلاصة كل التجارب الهندسية، المعمارية، التصميمية، والأمنية. 
> يحتوي هذا المستند على **برومبتات ذكاء اصطناعي احترافية متسلسلة (Production-Ready AI Prompts)** مصممة بأعلى معايير الـ Prompt Engineering لتوجيه أي AI (سواء Claude, GPT-4o, Cursor, أو Antigravity) لبناء أي مشروع Full-Stack من الصفر وتوصيله لأعلى من مستوى هذا المشروع في كل شيء: **(أداء، تصميم مبهر، أمان حديدي، وسلاسة موبايل استثنائية).**

---

## 📑 فهرس مراحل بناء أي مشروع Full-Stack خارق

1. [خريطة هيكل المشروع الاحترافي (Production Folder Architecture)](#1-خريطة-هيكل-المشروع-الاحترافي-production-folder-architecture)
2. [المرحلة 1: برومبت تهيئة المشروع والأساسات (Project Genesis Prompt)](#المرحلة-1-برومبت-تهيئة-المشروع-والأساسات-project-genesis-prompt)
3. [المرحلة 2: برومبت نظام التصميم والواجهات الفاخرة (Design System & UI/UX Prompt)](#المرحلة-2-برومبت-نظام-التصميم-والواجهات-الفاخرة-design-system--uiux-prompt)
4. [المرحلة 3: برومبت الباك إند وقواعد البيانات (Backend & Database Architecture Prompt)](#المرحلة-3-برومبت-الباك-إند-وقواعد-البيانات-backend--database-architecture-prompt)
5. [المرحلة 4: برومبت الأمان والمصادقة الصارمة (Security & Authentication Prompt)](#المرحلة-4-برومبت-الأمان-والمصادقة-الصارمة-security--authentication-prompt)
6. [المرحلة 5: برومبت تدفق البيانات والمزامنة السحابية (Cloud Sync & State Flow Prompt)](#المرحلة-5-برومبت-تدفق-البيانات-والمزامنة-السحابية-cloud-sync--state-flow-prompt)
7. [المرحلة 6: برومبت المكونات التفاعلية المتقدمة (Interactive Tooling Prompt)](#المرحلة-6-برومبت-المكونات-التفاعلية-المتقدمة-interactive-tooling-prompt)
8. [المرحلة 7: برومبت الاختبارات والتدقيق النهائي (Automated QA & Audit Prompt)](#المرحلة-7-برومبت-الاختبارات-والتدقيق-النهائي-automated-qa--audit-prompt)
9. [جدول الأفخاخ القاتلة وحلولها البرمجية (The Gotchas & Instant Fixes Matrix)](#9-جدول-الأفخاخ-القاتلة-وحلوها-البرمجية-the-gotchas--instant-fixes-matrix)

---

## 1. خريطة هيكل المشروع الاحترافي (Production Folder Architecture)

اعتمد دائماً هذا الترتيب القياسي في Next.js (App Router):

```text
my-fullstack-app/
├── app/                           # مسارات App Router
│   ├── (auth)/                    # مجموعة مسارات المصادقة (login, register, forgot-password)
│   ├── (platform)/                # مسارات المنصة المحمية داخل Layout موحد
│   │   ├── dashboard/             # لوحة التحكم الرئيسية
│   │   ├── profile/               # الحساب الشخصي
│   │   └── ...                    # صفحات الميزات
│   ├── admin/                     # لوحة الإدارة والصلاحيات العليا
│   ├── api/                       # مسارات الـ Backend REST API
│   │   ├── auth/                  # login, refresh, logout
│   │   ├── admin/                 # إجراءات الإدارة المحمية
│   │   └── ...                    
│   ├── layout.tsx                 # الجذر العام، الثيم، وتوفير السياقات
│   └── page.tsx                   # الصفحة الترويجية (Landing Page)
├── components/                    # المكونات القابلة لإعادة الاستخدام
│   ├── ui/                        # مكونات التصميم الأساسية (buttons, modals, badges, inputs)
│   ├── navbar.tsx                 # الهيدر الموحد
│   ├── MobileSidebar.tsx          # القائمة الجانبية المنزلقة للموبايل
│   └── MobileTaskbar.tsx          # شريط المهام السفلي للموبايل
├── context/                       # سياقات إدارة الحالة ومزامنة السحابة (Auth, App, Admin, Data)
├── lib/                           # أدوات ومكتبات النظام (jwt, utils, rate-limiter, supabase)
├── __tests__/                     # حزمة الاختبارات الآلية وفحص الأمان
├── public/                        # الملفات الثابتة، الصور، والشعارات
├── next.config.ts                 # ترويسات الأمان، ضغط الصور، وتكوين Next.js
└── PRODUCTION_STANDARDS.md        # ملف المعايير المعتمد
```

---

## المرحلة 1: برومبت تهيئة المشروع والأساسات (Project Genesis Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت في بداية أي مشروع جديد لضبط الإعدادات، التبعيات، وسكربتات البناء لمنع الأخطاء الشائعة من اليوم الأول.

```markdown
Role: Principal Full-Stack Architect.
Task: Initialize the foundational configuration for a high-performance Next.js 16+ enterprise application using TypeScript and Tailwind CSS.
Requirements:
1. Configure `package.json` scripts: Use `"build": "next build --webpack"` to prevent Turbopack Google Font timeout issues in CI/Vercel.
2. Setup `tsconfig.json` with strict TypeScript checks, path aliases (`@/*` pointing to `./*`), and modern module resolution.
3. Configure `next.config.ts` with:
   - `poweredByHeader: false` (hide Next.js fingerprint).
   - `compress: true` (gzip/brotli compression).
   - Enterprise HTTP security headers: CSP, HSTS, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy.
4. Establish clean folder architecture: `app/`, `components/ui/`, `context/`, `lib/`, and `__tests__/`.
5. Ensure zero-dependency installation errors and strict React 19 compatibility.
```

---

## المرحلة 2: برومبت نظام التصميم والواجهات الفاخرة (Design System & UI/UX Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت لإنشاء واجهات ساحرة (Bilingual, Dark/Light, Glassmorphism, Mobile-First).

```markdown
Role: Lead Design Technologist & UI/UX Architect.
Task: Construct a world-class, premium design system with bilingual RTL/LTR and dark/light support.
Design Standards to Enforce:
1. Palette Tokens: Never use raw saturated primaries. Use curated Zinc/Slate neutrals paired with refined semantic accents (Sky for primary, Emerald for success, Amber for warning, Rose for danger).
2. Glassmorphism: Never use raw backdrop-blur. Always combine it with light tint and subtle borders:
   - Light: `bg-white/80 backdrop-blur-md border border-zinc-200/80 shadow-sm`
   - Dark: `bg-zinc-900/80 backdrop-blur-md border border-zinc-800/80 shadow-2xl`
3. Icon Badging Formula: All major section/card icons must be enclosed in rounded container badges:
   `h-9 w-9 rounded-xl bg-sky-500/10 dark:bg-sky-400/15 border border-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center`
4. Mobile Trio Layout (Crucial Layering):
   - Sticky Mobile Header: `sticky top-0 z-50`
   - Sliding Drawer Sidebar: `fixed inset-y-0 z-[60]` with backdrop at `z-[55]` (MUST slide OVER header, not under it).
   - Mobile Taskbar: `fixed bottom-0 z-40 pb-safe` with role-based navigation.
5. Modal Portal Rule: All modals/dialogs MUST render via `createPortal(..., document.body)` with `z-[99999]` to escape CSS transform containing blocks (`framer-motion` page wrappers) and never get trapped under the mobile taskbar.
6. Tactile Micro-Interactions: Add `transition-all duration-200 active:scale-95 cursor-pointer` on all interactive touchpoints.
```

---

## المرحلة 3: برومبت الباك إند وقواعد البيانات (Backend & Database Architecture Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت لإنشاء جداول قاعدة بيانات PostgreSQL وسياسات الأمان RLS في Supabase.

```markdown
Role: Principal Database Architect & PostgreSQL Engineer.
Task: Design and write idempotent, production-ready PostgreSQL migration schemas with Row-Level Security (RLS) for Supabase.
Database Rules to Enforce:
1. Primary Keys: Always use `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`.
2. Timestamps: Include `created_at TIMESTAMPTZ DEFAULT NOW()` and `updated_at TIMESTAMPTZ DEFAULT NOW()` on every table, coupled with an automatic PL/pgSQL trigger function.
3. The JSONB Rule: Use normalized tables for core entities; use `JSONB` for flexible configurations, reaction arrays, and user preferences to eliminate table join overhead.
4. Indexing:
   - B-Tree indexes on all foreign keys, status flags, and `created_at DESC`.
   - Partial indexes on active records (e.g. `WHERE is_active = true`).
   - GIN indexes on JSONB fields.
5. The 4 Sacred RLS Policies per table:
   - Public Read: `FOR SELECT USING (is_published = true OR auth.uid() = author_id)`
   - Authenticated Insert: `FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id)`
   - Owner Update: `FOR UPDATE TO authenticated USING (auth.uid() = author_id)`
   - Admin Override: `FOR ALL TO authenticated USING ((auth.jwt() ->> 'role') IN ('admin', 'super-admin'))`
   - ANTI-RECURSION GUARD: Never query `profiles` table recursively inside a `profiles` RLS policy; use `auth.jwt()` metadata or `SECURITY DEFINER` functions.
```

---

## المرحلة 4: برومبت الأمان والمصادقة الصارمة (Security & Authentication Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت لتأمين نظام المصادقة وحماية الـ APIs من الاختراق والتخمين.

```markdown
Role: Senior Security Engineer & Penetration Tester.
Task: Implement an ironclad authentication and security system for Next.js App Router and API routes.
Security Implementation Requirements:
1. JWT via `jose`: Sign tokens strictly with `HS256`. Explicitly enforce `{ algorithms: ['HS256'] }` during verification to block Algorithm Confusion and `none`-alg attacks.
2. Dual-Token Architecture:
   - Access Token: Short-lived (15 mins), held in client memory state (never in localStorage).
   - Refresh Token: Long-lived (7 days), stored in `httpOnly: true, secure: true, sameSite: 'strict', path: '/'` cookie.
3. Build-Phase Guard: Wrap `JWT_SECRET` initialization with an `isBuildPhase` check so static page generation / CI never crashes when secrets are absent during build.
4. Role-Escalation Shield: In client profile update methods and API endpoints, explicitly strip `role` and `id` from payloads to prevent unauthorized privilege elevation.
5. In-Memory Sliding-Window Rate Limiter: Implement on `/api/auth/*` and proxy endpoints, auto-cleaning stale IPs and returning `429 Too Many Requests` with `Retry-After` header.
6. SSRF Defense: On any proxy route, rigorously block private IP ranges (10.x, 172.16.x, 192.168.x), loopback (127.0.0.1, ::1), and Cloud Metadata IPs (`169.254.169.254`, `metadata.google.internal`).
7. Credentials Guard: Never persist plain or hashed passwords in localStorage or profile update payloads.
```

---

## المرحلة 5: برومبت تدفق البيانات والمزامنة السحابية (Cloud Sync & State Flow Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت لحل مشكلة اختفاء التعديلات بعد عمل Deploy وضمان ثبات البيانات.

```markdown
Role: Cloud Systems Engineer.
Task: Build a resilient Cloud-First Hydration and State Management architecture between frontend contexts and Supabase.
State & Persistence Rules to Enforce:
1. The Anti-Override Rule: Never let empty localStorage or hardcoded initial code constants overwrite real cloud database records after a new deployment or on a fresh device.
2. Cloud-First Hydration Pattern:
   - On app mount, prioritize fetching active state from Supabase.
   - If cloud record exists, update local React state and refresh localStorage cache.
   - Only fallback to default constants if database is confirmed empty or unreachable.
3. Atomic Mutation Operations: For counters (likes, views, enrollments), never read-then-write from frontend (`count + 1`). Always use database-level atomic RPC functions (`increment_counter`) to prevent race conditions.
4. Coalesced Cloud Writes: For rapid user input (sliders, frequent clicks), buffer updates and execute a single consolidated cloud write to prevent exhausting database connection limits.
```

---

## المرحلة 6: برومبت المكونات التفاعلية المتقدمة (Interactive Tooling Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت لبناء أدوات تفاعلية مخصصة (Canvas Cropper, Secure Lightbox) بدون مكتبات خارجية.

```markdown
Role: Frontend Creative Engineer & Canvas Specialist.
Task: Build zero-dependency, ultra-smooth interactive media components in React 19 / TypeScript.
Components to Build:
1. Zero-Dependency Avatar Cropper (`AvatarCropModal`):
   - Built on HTML5 Canvas.
   - Touch-enabled Pan & Drag using pointer events with `setPointerCapture`.
   - Multi-touch pinch-to-zoom on mobile + mouse wheel zoom + slider (80% to 350%).
   - 90° clockwise step rotation.
   - SVG overlay with dimmed backdrop mask (`rgba(0,0,0,0.65)`), dashed crop circle, and rule-of-thirds alignment grid.
   - Real-time 60fps live mini avatar preview.
   - High-resolution Retina export (400x400) compressed to lightweight JPEG/WebP dataURL (~50KB).
   - Rendered via `createPortal(..., document.body)` with `z-[99999]`.
2. Privacy-Protected Lightbox (`AvatarLightboxModal`):
   - Fullscreen glassmorphic preview with smooth spring animation.
   - Privacy protection: Disable right-click (`onContextMenu={(e) => e.preventDefault()}`), disable dragging (`draggable={false}`, `pointer-events-none`).
   - Keyboard `Escape` and backdrop tap to close.
```

---

## المرحلة 7: برومبت الاختبارات والتدقيق النهائي (Automated QA & Audit Prompt)
> 📋 **الاستخدام:** انسخ هذا البرومبت لإنشاء وتشغيل اختبارات الأمان الآلية والتحقق من سلامة المشروع.

```markdown
Role: Principal QA Automation & AppSec Engineer.
Task: Write automated test suites in `__tests__/` verifying security, concurrency, and production readiness.
Test Suites to Create:
1. `__tests__/security-audit.test.ts`:
   - Static analysis: Verify passwords never appear in localStorage or update payloads; verify `role` is stripped from client mutations; verify JWT secret production failure guard.
   - Dynamic API: Verify unauthenticated requests to protected endpoints return 401; verify invalid tokens return 401; verify SSRF proxy blocks `169.254.169.254` with 403.
2. `__tests__/production-readiness.test.ts`:
   - Flood Simulation: Send 100 concurrent requests to test rate limiter effectively triggers HTTP 429.
   - Concurrency Chaos Test: Simulate 250 concurrent logical state updates ensuring zero state loss.
3. Build Verification: Run `npm run build` ensuring 100% of routes compile statically with exit code 0 and zero TypeScript errors.
```

---

## 9. جدول الأفخاخ القاتلة وحلولها البرمجية (The Gotchas & Instant Fixes Matrix)

احفظ هذا الجدول؛ فهو يختصر أشهر المشاكل التي تضيع أياماً من العمل:

| المشكلة (The Trap) | السبب الحقيقي (Root Cause) | الحل الهندسي الفوري (Instant Fix) |
| :--- | :--- | :--- |
| **تعطل `next build` بسبب تنزيل الخطوط** | مهلة تنزيل خطوط Google Font عبر Turbopack. | تغيير سكريبت الـ Build إلى `"build": "next build --webpack"`. |
| **فشل الـ Build بسبب تصدير ثوابت من `page.tsx`** | Next.js 16 يمنع تصدير أي كائن غير الـ Page والـ Metadata. | احذف كلمة `export` من الثوابت داخل `page.tsx` أو انقلها لملف خارجي. |
| **المودال ينزل لأسفل ويختفي تحت شريط الموبايل** | الصفحة تحتوي على `transform` من Framer Motion يكسر `position: fixed`. | استخدم دائماً `createPortal(modalJSX, document.body)`. |
| **السايدبار يفتح تحت شريط الهيدر العلوي** | الهيدر واخد `z-50` والسايدبار `z-40`. | اضبط السايدبار على `z-[60]` وخلفية التعتيم على `z-[55]`. |
| **تعطل بناء الـ CI/CD بسبب غياب `JWT_SECRET`** | كود الـ JWT يرمي خطأ أثناء جمع بيانات الصفحات الثابتة. | ضع فحص `isBuildPhase` لمنع الخطأ أثناء التوليد الثابت. |
| **البيانات والإعدادات تعود للقيم الافتراضية بعد الـ Deploy** | الكود يعتمد على LocalStorage فارغة ويستبدل بيانات السحابة. | طبق نمط **Cloud-First Hydration** واستعلم من السحابة أولاً. |
| **انهيار قاعدة البيانات في Supabase بـ Recursion** | سياسة RLS لجدول `profiles` تفحص نفس الجدول باستعلام `SELECT`. | استخدم بيانات التوكن `(auth.jwt() ->> 'role')` أو دالة `SECURITY DEFINER`. |
| **ثغرة تصعيد الصلاحيات (Role Escalation)** | استقبال حقل `role` في طلب تعديل البروفايل وتحديثه مباشرة. | جرد الـ Payload من حقل `role` برمجياً في الكلاينت والسيرفر. |
| **اختراق السيرفر الداخلي عبر البروكسي (SSRF)** | البروكسي يرسل طلبات لـ `localhost` أو `169.254.169.254`. | طبق دالة فحص الـ IP وحظر العناوين الخاصة والميتاداتا السحابية. |

---

> 🎯 **كيف تستخدم هذا الدليل في أي مشروع جديد؟**
> 1. ابدأ محادثتك مع أي ذكاء اصطناعي بنسخ **البرومبت العام (Master AI Prompt)** في بداية الملف.
> 2. مرر له برومبت كل مرحلة بالترتيب من **المرحلة 1 حتى المرحلة 7**.
> 3. راجع مشروعك مع **جدول الأفخاخ القاتلة** لضمان خلوه التام من الأخطاء.
> **النتيجة:** ستحصل على مشروع متكامل، فائق الجمال والسرعة، محمي أمنياً بأعلى المعايير، وجاهز للإنتاج فوراً! 🚀
