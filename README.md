<div align="center">
  <a href="https://github.com/izzeldeenn/midad">
    <img src="apps/web/public/icon.svg" alt="شعار مِداد MIDĀD" width="112" height="112" />
  </a>

  <h1>مِداد <span aria-hidden="true">·</span> MIDĀD</h1>

  <p><strong>بيت رقمي للفن والفنانين.</strong><br />
  An independent, open-source digital community for art students, graduates and artists.</p>

  <p>
    <a href="https://github.com/izzeldeenn/midad/actions/workflows/ci.yml"><img src="https://github.com/izzeldeenn/midad/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="https://github.com/izzeldeenn/midad/stargazers"><img src="https://img.shields.io/github/stars/izzeldeenn/midad?style=for-the-badge&amp;logo=github" alt="Stars" /></a>
    <a href="https://github.com/izzeldeenn/midad/contributors"><img src="https://img.shields.io/github/contributors/izzeldeenn/midad?style=for-the-badge&amp;color=2457FF" alt="Contributors" /></a>
    <img src="https://img.shields.io/badge/License-AGPL--3.0--or--later-lightgrey?style=for-the-badge" alt="Proposed license" />
    <img src="https://img.shields.io/badge/Arabic_first-2457FF?style=for-the-badge" alt="Arabic first" />
  </p>

  <p>
    <a href="#quickstart"><img src="https://img.shields.io/badge/Quick_start-111111?style=for-the-badge" alt="Quick start" /></a>
    <a href="#docs"><img src="https://img.shields.io/badge/Docs-5D4C91?style=for-the-badge" alt="Documentation" /></a>
    <a href="#contributing"><img src="https://img.shields.io/badge/Contribute-E36F61?style=for-the-badge" alt="Contribute" /></a>
    <a href="apps/web/app/%5Blocale%5D/developers/page.tsx"><img src="https://img.shields.io/badge/Developers-0F766E?style=for-the-badge" alt="Developers page" /></a>
  </p>
</div>

---

<a id="overview"></a>

## نظرة عامة

مِداد ليس معرضًا إلكترونيًا ولا شبكة اجتماعية فحسب؛ إنه **مساحة متكاملة للفنان وللمطور معًا**. نبني منصة تحترم العمل الفني وتحمي صاحبه، وفي الوقت نفسه تبقى مفتوحة للمراجعة والتطوير والتوسّع بمشاركة المجتمع.

- **للفنان:** ملف شخصي قابل للمشاركة، معرض أعمال بخصوصيات مدروسة، منشورات وتعليقات وتفاعلات، ونقد فني منظّم.
- **للمجتمع:** بحث موحّد، متابعات، محفوظات، معارض رقمية، وسياسات واضحة بالعربية والإنجليزية.
- **للمطور:** معمارية معيارية مفهومة، RLS صريح، Server Actions، مكوّنات مشتركة، ووثائق تشرح القرارات لا الكود فقط.

> **ملاحظة حالة الواجهة:** بعض المسارات المكتملة تقنيًا مخفية مؤقتًا من التنقل وتعرض رسالة «غير متاح حاليًا»: السفراء، التحديات، مركز التعلم، السوق، التعاون، الفعاليات، والألعاب. الكود وقاعدة البيانات محفوظان ويمكن إعادة إظهارهما لاحقًا.

### ما يميز مِداد

| | | |
| :--- | :--- | :--- |
| **هوية فنية كاملة** | **معرض محمي** | **مجتمع حيّ** |
| عضويات متعددة، انتماء أكاديمي، ومسار توثيق للطلاب. | مستويات عام/غير مدرج/خاص مع تخزين خاص وروابط موقّعة. | منشورات، تعليقات، إعجابات، حفظ، متابعة، وبلاغات. |
| **عربي أولًا** | **أمان بالتصميم** | **مساحة للمطورين** |
| RTL/LTR من الأساس، مع ملفات ترجمة متطابقة. | RLS على كل الجداول، RPCs محمية، CSP بآلية nonce، وحدّ معدل. | npm workspaces، أنواع صارمة، اختبارات RLS، وصفحة [مطورين](apps/web/app/%5Blocale%5D/developers/page.tsx). |

### المبادئ

1. الوظائف الأساسية مجانية.
2. لا نبيع بيانات الأعضاء أو الأعمال الفنية.
3. يحتفظ الفنان بملكية أعماله.
4. المشروع مستقل عن أي مؤسسة تعليمية ولا يدّعي تمثيلًا رسميًا لأي جامعة.
5. الشفافية والاستدامة والانفتاح التقني.

---

<a id="quickstart"></a>

## التشغيل السريع

### المتطلبات

- Node.js 22+ (الحد الأدنى 20.9)
- npm 10+
- مشروع Supabase — اختياري للتصفح العام، مطلوب للميزات المحمية

```bash
git clone https://github.com/izzeldeenn/midad.git
cd midad
npm install
cp .env.example apps/web/.env.local
npm run dev
```

ثم افتح <http://localhost:3000/ar> أو <http://localhost:3000/en>.

<details>
<summary><strong>تهيئة Supabase وقاعدة البيانات</strong></summary>

املأ `apps/web/.env.local` من **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SECRET_KEY=your-secret-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> **مهم:** `SUPABASE_SECRET_KEY` للخادم فقط. لا تضعه أبدًا في متغير يبدأ بـ `NEXT_PUBLIC_`.

لقاعدة جديدة نفّذ [`supabase/apply_all.sql`](supabase/apply_all.sql) ثم [`supabase/seed.sql`](supabase/seed.sql) في SQL Editor.<br />
لقاعدة طبّقت المرحلة الخامسة سابقًا نفّذ [`supabase/apply_phase6.sql`](supabase/apply_phase6.sql).<br />
لتفاصيل الترحيلات والسياسات راجع [`docs/DATABASE.md`](docs/DATABASE.md).

في Supabase → Authentication → URL Configuration أضف:

- Site URL: `http://localhost:3000`
- Redirect URL: `http://localhost:3000/auth/callback`

</details>

<details>
<summary><strong>منح أول مدير</strong></summary>

سجّل من `/ar/register`، ثم نفّذ في SQL Editor:

```sql
insert into public.user_roles (user_id, role_id)
select p.id, r.id
from public.profiles p
cross join public.roles r
where p.username = 'your_username'
  and r.slug = 'administrator'
on conflict do nothing;
```

ستظهر أدوات الإشراف بعدها على `/ar/admin`.

</details>

### الجودة والاختبارات

```bash
npm run check                                   # ESLint + TypeScript
npm run build                                   # بناء الإنتاج
bash scripts/test-rls.sh                        # اختبارات RLS محليًا
SMOKE_ALLOW_DEGRADED=1 bash scripts/smoke-test.sh http://localhost:3000
bash scripts/smoke-test.sh https://your-domain.com
```

---

<a id="stack"></a>

## البنية التقنية

<div align="center">

<a href="https://nextjs.org/docs"><img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&amp;logo=nextdotjs&amp;logoColor=white" alt="Next.js 16" /></a>
<a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-149eca?style=for-the-badge&amp;logo=react&amp;logoColor=white" alt="React 19" /></a>
<a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind-v4-06b6d4?style=for-the-badge&amp;logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS v4" /></a>
<a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=for-the-badge&amp;logo=typescript&amp;logoColor=white" alt="TypeScript strict" /></a>
<a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-PostgreSQL-3fcf8e?style=for-the-badge&amp;logo=supabase&amp;logoColor=black" alt="Supabase" /></a>
<a href="https://docs.npmjs.com/cli/using-npm/workspaces"><img src="https://img.shields.io/badge/npm-workspaces-cb3837?style=for-the-badge&amp;logo=npm&amp;logoColor=white" alt="npm workspaces" /></a>

</div>

```text
Browser  →  proxy.ts  →  app/[locale]/**  →  modules/*/actions.ts  →  Supabase
             │                 │                    │                    ├─ Auth
             ├─ CSP + nonce    ├─ Server Components  ├─ Zod + rate limit  ├─ PostgreSQL + RLS + RPCs
             ├─ Locale guard   └─ Client Components  └─ Ownership checks  └─ Storage (private buckets)
             └─ Session refresh
```

### هيكل المستودع

```text
apps/web/          تطبيق Next.js: المسارات، المكونات، الجلسة، الـ Server Actions
packages/config/   إعدادات TypeScript مشتركة
packages/shared/   الثوابت ومخططات Zod المشتركة
packages/ui/       مكوّنات واجهة خالية من منطق العمل
packages/database/ أنواع صفوف قاعدة البيانات
supabase/          الترحيلات، البيانات الأولية، واختبارات RLS
scripts/           النسخ الاحتياطي، الاستعادة، وفحص ما بعد النشر
docs/              المواصفة، المعمارية، قاعدة البيانات، الأمان، العمليات، المساهمة
```

---

<a id="status"></a>

## الحالة الحالية

| المرحلة | الحالة | ملخص |
| :--- | :---: | :--- |
| 0 — التأسيس | ✅ | monorepo، Next.js 16، i18n، تصميم، وثائق، CI |
| 1 — Core Foundation | ✅ | هوية، عضويات، ملفات، أدوار، مصادقة، إدارة أولية |
| 2 — Profiles & Portfolio | ✅ | أعمال فنية، خصوصية، معالجة صور، معرض عام |
| 3 — Community | ✅ | منشورات، تعليقات، تفاعلات، بحث، إشراف |
| 4 — Launch Preparation | ✅ | CSP، حدّ معدل، سياسات، RLS tests، مراقبة، سكربتات تشغيل |
| 5 — Community Growth | ✅ | في الكود؛ الواجهة مخفية مؤقتًا |
| 6 — Expansion | ✅ | في الكود؛ الواجهة مخفية مؤقتًا |

> البوابات اليدوية قبل الإطلاق العام — مثل التطبيق على Supabase حقيقي، اختبار الهواتف، والنسخ الاحتياطي/الاستعادة الفعليين — ما زالت متبقية وتُتتبع في [`docs/LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md).

---

<a id="docs"></a>

## الوثائق

| الوثيقة | ما تجدها فيها |
| :--- | :--- |
| [`PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) | المرجع الكامل: التأسيس، PRD، التصميم، وخطة التنفيذ |
| [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) | المعمارية الفعلية وحدود الوحدات |
| [`DATABASE.md`](docs/DATABASE.md) | الجداول، السياسات، الدوال، وطريقة الترحيل |
| [`SECURITY.md`](docs/SECURITY.md) | نموذج التهديد وقائمة الأمان |
| [`OPERATIONS.md`](docs/OPERATIONS.md) | النشر، المراقبة، النسخ الاحتياطي، والاستجابة للحوادث |
| [`LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md) | البوابات المتبقية قبل الإطلاق |
| [`CONTRIBUTING.md`](docs/CONTRIBUTING.md) | قواعد المساهمة وتقاليد الكود |
| [`supabase/tests/README.md`](supabase/tests/README.md) | اختبارات RLS القابلة للتنفيذ |
| [`AGENTS.md`](AGENTS.md) | إرشادات وكلاء البرمجة |

روابط إضافية: [صفحة المطورين](apps/web/app/%5Blocale%5D/developers/page.tsx) · [الترحيلات](supabase/migrations) · [سياسة الخصوصية](apps/web/app/%5Blocale%5D/privacy/page.tsx) · [الشعار](apps/web/public/icon.svg).

---

<a id="contributing"></a>

## المساهمة

المشروع مفتوح للمساهمة، ومسارات الواجهة، البيانات، التصميم، والتوثيق كلها مرحّب بها.

1. اقرأ [`PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) و[`ARCHITECTURE.md`](docs/ARCHITECTURE.md).
2. اختر قضية صغيرة أو افتح نقاشًا قبل عمل كبير.
3. اعمل على فرع من `main`، ثم شغّل `npm run check` و`npm run build` و`bash scripts/test-rls.sh`.
4. افتح PR وصف فيه التغيير، السبب، والاختبارات — مع لقطات للوضعين الفاتح والداكن وللغتين.

ابدأ من [الأخطاء والاقتراحات](https://github.com/izzeldeenn/midad/issues) أو اقرأ [دليل المساهمة الكامل](docs/CONTRIBUTING.md).

---

<a id="security"></a>

## الأمان والخصوصية

- كل جدول في `public` عليه RLS وسياسات صريحة؛ لا يتم تعطيل RLS.
- القراءات الحساسة تمر عبر RPCs مثل `get_public_profile()` و`get_feed_posts` و`get_learning_path_detail` حتى لا تتسرب بيانات خاصة.
- المفاتيح السرية تبقى في الخادم فقط، ولا تُعرض أبدًا باسم `NEXT_PUBLIC_*`.
- ترويسات الأمان وCSP بآلية nonce تُولَّد في `proxy.ts`.
- للإبلاغ عن ثغرة أو لمخاوف الخصوصية افتح [Issue خاص](https://github.com/izzeldeenn/midad/issues) أو راجع [`docs/SECURITY.md`](docs/SECURITY.md).

---

<a id="license"></a>

## الرخصة

- الكود: **AGPL-3.0-or-later** — مقترح ومعتمد مبدئيًا رهن المراجعة القانونية النهائية.
- الأعمال الفنية المنشورة على المنصة تظل ملكًا لأصحابها.
- لا يجوز استخدام الأعمال في تدريب نماذج الذكاء الاصطناعي أو إعادة بيعها دون موافقة مستقلة وصريحة.
- تفاصيل المحتوى والسياسات في [سياسة حقوق النشر](apps/web/app/%5Blocale%5D/copyright/page.tsx) و[سياسة الخصوصية](apps/web/app/%5Blocale%5D/privacy/page.tsx).

---

<div align="center">

صُنع في مِداد — مجتمع يمنح الكود معنى، والفن مكانًا يُرى فيه.

[⬆ العودة للأعلى](#overview) · [الوثائق](#docs) · [المساهمة](#contributing) · [المطورون](apps/web/app/%5Blocale%5D/developers/page.tsx)

</div>
