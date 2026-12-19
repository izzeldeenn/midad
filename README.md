# مِداد | MIDĀD

**مجتمع فني رقمي مستقل ومفتوح المصدر** لطلاب الفنون الجميلة والتطبيقية والخريجين والفنانين.
An independent, open-source digital community for art students, graduates and artists.

- **الوثيقة المرجعية الكاملة:** [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) (التأسيس + PRD + التصميم التقني + خطة التنفيذ)
- **الحالة الحالية:** المرحلة صفر (التأسيس) + المرحلة الأولى (Core Foundation) + المرحلة الثانية (Profiles & Portfolio) + المرحلة الثالثة (Community) + المرحلة الرابعة (Launch Preparation) + المرحلة الخامسة (Community Growth: التحديات والنقد الفني والإنجازات والمعارض الرقمية وسفراء الأقسام) + المرحلة السادسة (Learning Hub · Marketplace · Collaboration · Events · Art Games) — انظر [ما تم تنفيذه](#ما-تم-تنفيذه-حتى-الآن)

---

## ما هو مِداد؟

مِداد ليس معرضًا إلكترونيًا ولا شبكة اجتماعية فحسب، بل مساحة متكاملة تتيح للفنان:

- بناء **ملف شخصي ومعرض أعمال دائم** قابل للمشاركة.
- اختيار **العضوية** (طالب، خريج، فنان، معلّم، مؤسسة) وربط الجامعة والكلية والقسم، مع مسار **توثيق للطلاب**.
- المشاركة في **مجتمع** منشورات وتعليقات وتفاعلات ومتابعة وبحث (المرحلة الثالثة) إضافة إلى تحديات ونقد فني وإنجازات (المرحلة الخامسة).
- استكشاف **معارض رقمية منسّقة** وإبراز **سفراء الأقسام** (المرحلة الخامسة).
- **التعلّم** عبر مسارات ودروس وموارد وحفظ الدروس وتقييمها (المرحلة السادسة).
- **سوق الأعمال والخدمات** بنماذج منتجات واستفسارات مباشرة من البائع (بدون مدفوعات أو طلبات في الإصدار الأول) (المرحلة السادسة).
- **التعاون على المشاريع** بالتقديم والمراجعة والعضوية، و**الفعاليات** بالتسجيل والحضور (المرحلة السادسة).
- **ألعاب فنية** (Color Master · Composition Challenge · Shape Puzzle · Art Quiz) مع نتائج ولوحة صدارة وإنجازات (المرحلة السادسة).

### المبادئ الأساسية

1. الوظائف الأساسية مجانية.
2. لا نبيع بيانات الأعضاء أو الأعمال الفنية.
3. يحتفظ المستخدم بملكية أعماله.
4. المشروع مستقل عن أي مؤسسة تعليمية ولا يدّعي التمثيل الرسمي لأي جامعة.
5. الشفافية والاستدامة والانفتاح التقني.

---

## البنية التقنية

| الطبقة | التقنية |
| --- | --- |
| الواجهة | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 |
| المكونات | حزمة `@midad/ui` مشتركة + أنماط design tokens في `globals.css` |
| الخلفية | Next.js Server Actions · Route Handlers |
| البيانات والمصادقة | Supabase · PostgreSQL · Supabase Auth · Row Level Security |
| التخزين | Supabase Storage (bucket `avatars` عام، و`artworks` و`posts` و`learning` و`products` و`events` خاصة بسياسات لكل مستخدم وروابط موقعة) + Sharp لإعادة ترميز الصور |
| الترجمة | العربية (RTL) والإنجليزية (LTR) عبر ملفات `messages/ar.json` و `messages/en.json` |
| الجودة | ESLint · TypeScript strict · GitHub Actions CI |

### هيكل المستودع

```text
.
├── apps/
│   └── web/                     # تطبيق Next.js
│       ├── app/[locale]/        # الصفحات (RTL/LTR)
│       ├── components/          # مكونات الواجهة
│       ├── lib/                 # Supabase, i18n, session, validation
│       ├── messages/            # ar.json / en.json
│       ├── modules/             # Server Actions لكل وحدة
│       └── proxy.ts             # توجيه اللغة + حماية المسارات + تحديث الجلسة
├── packages/
│   ├── config/                  # إعدادات TypeScript المشتركة
│   ├── database/                # أنواع صفوف قاعدة البيانات
│   ├── shared/                  # الثوابت ومخططات Zod المشتركة
│   └── ui/                      # مكونات UI مشتركة
├── supabase/
│   ├── migrations/              # ترحيلات قاعدة البيانات
│   ├── seed.sql                 # البيانات الأولية (الجامعات والأقسام)
│   └── tests/                   # اختبارات RLS/الصلاحيات القابلة للتنفيذ (PostgreSQL محلي)
├── scripts/
│   ├── test-rls.sh              # تشغيل اختبارات RLS على عنقود PostgreSQL مؤقت
│   ├── backup.sh                # نسخ احتياطي موثّق لقاعدة البيانات (pg_dump)
│   ├── restore.sh               # استعادة نسخة احتياطية إلى قاعدة مستهدفة
│   └── smoke-test.sh            # فحص ما بعد النشر (صفحات، ترويسات، CSP، صحة)
├── docs/                        # المعمارية، قاعدة البيانات، الأمان، العمليات، قائمة الإطلاق، المساهمة
├── .github/workflows/ci.yml     # CI
├── AGENTS.md                    # إرشادات وكلاء البرمجة
└── docs/PRODUCT_SPEC.md         # وثيقة المنتج الكاملة
```

---

## التشغيل المحلي

### المتطلبات

- Node.js 22+ (الحد الأدنى 20.9)
- npm 10+
- مشروع Supabase (سحابي أو محلي عبر Supabase CLI)

### 1. تثبيت الحزم

```bash
npm install
```

### 2. تهيئة Supabase

أنشئ مشروع Supabase ثم نفّذ ملفات الترحيل بالترتيب من **SQL Editor**:

1. `supabase/migrations/0001_identity_schema.sql`
2. `supabase/migrations/0002_roles_rls_functions.sql`
3. `supabase/migrations/0003_storage.sql`
4. `supabase/migrations/0004_artworks_schema.sql`
5. `supabase/migrations/0005_artwork_storage.sql`
6. `supabase/migrations/0006_community_schema.sql`
7. `supabase/migrations/0007_community_storage.sql`
8. `supabase/migrations/0008_challenges_critique_schema.sql`
9. `supabase/migrations/0009_exhibitions_ambassadors_schema.sql`
10. `supabase/migrations/0010_learning_schema.sql`
11. `supabase/migrations/0011_learning_storage.sql`
12. `supabase/migrations/0012_marketplace_schema.sql`
13. `supabase/migrations/0013_marketplace_storage.sql`
14. `supabase/migrations/0014_collaboration_schema.sql`
15. `supabase/migrations/0015_events_games_schema.sql`
16. `supabase/migrations/0016_events_storage.sql`
17. `supabase/seed.sql`

أو نفّذ الملف المجمّع `supabase/apply_all.sql` مرة واحدة في SQL Editor على مشروع جديد.
إذا كنت طبّقت المرحلة الأولى سابقًا، نفّذ `supabase/apply_phase2.sql` (يضم الترحيلين 0004 و0005)، ثم `supabase/apply_phase3.sql` (يضم الترحيلين 0006 و0007)، ثم `supabase/apply_phase5.sql` (يضم الترحيلين 0008 و0009)، ثم `supabase/apply_phase6.sql` (يضم الترحيلات 0010–0016).

أو باستخدام Supabase CLI:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push        # يطبق الترحيلات
# ثم نفّذ محتوى supabase/seed.sql على قاعدة البيانات
# أو محليًا: supabase init && supabase start && supabase db reset
```

في **Authentication → URL Configuration**:

- Site URL: `http://localhost:3000`
- Redirect URLs:
  - `http://localhost:3000/auth/callback`
  - `https://your-domain.com/auth/callback`

> لا مشكلة إن أضفت `?next=...` ضمن الرابط؛ Supabase يقبل النطاق الأساسي مع باراميترات الاستعلام.

### 3. متغيرات البيئة

```bash
cp .env.example apps/web/.env.local
```

املأ القيم من **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SECRET_KEY=your-secret-key   # خادم فقط — لحذف الحساب
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# اختياري للسكربتات فقط (لا يُعرض للمتصفح): اتصال PostgreSQL المباشر للنسخ الاحتياطي
# SUPABASE_DB_URL=postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres
```

> المشاريع الأقدم تستخدم `NEXT_PUBLIC_SUPABASE_ANON_KEY` و`SUPABASE_SERVICE_ROLE_KEY`؛ الكود يدعم الاسمين.
> **مهم:** لا تضع `SUPABASE_SECRET_KEY` أو `SUPABASE_SERVICE_ROLE_KEY` أبدًا في متغير يبدأ بـ `NEXT_PUBLIC_` أو في كود العميل.
> بدون Supabase يمكن تشغيل الواجهة العامة فقط، وستظهر رسالة إعداد للمسارات التي تحتاج قاعدة البيانات.

### 4. التشغيل

```bash
npm run dev        # http://localhost:3000
npm run typecheck  # فحص TypeScript
npm run lint       # ESLint
npm run build      # بناء الإنتاج
npm run check      # lint + typecheck

bash scripts/test-rls.sh                         # اختبارات RLS والصلاحيات محليًا (بدون Supabase)
SMOKE_ALLOW_DEGRADED=1 scripts/smoke-test.sh http://localhost:3000  # فحص محلي بدون مفاتيح
scripts/smoke-test.sh https://your-domain.com    # فحص الإطلاق مع Supabase مُهيأ
```

### 5. منح أول مدير

سجّل حسابك من `/ar/register` ثم نفّذ في SQL Editor:

```sql
insert into public.user_roles (user_id, role_id)
select p.id, r.id
from public.profiles p
cross join public.roles r
where p.username = 'your_username'
  and r.slug = 'administrator'
on conflict do nothing;
```

بعدها ستظهر صلاحية الإدارة في `/ar/admin` مع طلبات توثيق الطلاب والبلاغات وسجل العمليات وأدوات الإشراف.

---

## ما تم تنفيذه حتى الآن

### المرحلة صفر — التأسيس

- [x] مستودع npm workspaces منظم (`apps/web` + `packages/*`).
- [x] Next.js 16 + React 19 + TypeScript strict + Tailwind v4 + مكونات UI مشتركة.
- [x] نظام ترجمة كامل (ar/en) مع RTL/LTR وتنسيق التواريخ والأرقام.
- [x] نظام تصميم: ألوان، وضع داكن، خطوط، مكونات وصولية.
- [x] وثائق المعمارية وقاعدة البيانات والأمان والمساهمة + `AGENTS.md`.
- [x] CI عبر GitHub Actions.
- [x] PWA manifest وأيقونات SVG (service worker لاحقًا).

### المرحلة الأولى — Core Foundation

- [x] قاعدة بيانات: الجامعات/الكليات/الأقسام، الملفات، العضويات، الأدوار، طلبات التوثيق، سجل التدقيق.
- [x] تفعيل RLS على جميع الجداول + دوال `SECURITY DEFINER` محمية + RPCs.
- [x] التسجيل بالبريد، تأكيد البريد، الدخول، الخروج، استعادة كلمة المرور.
- [x] حماية المسارات وتحديث الجلسات عبر `proxy.ts` + `@supabase/ssr`.
- [x] Onboarding: اختيار العضويات (متعددة) والانتماء الأكاديمي.
- [x] الملفات الشخصية العامة مع رابط مستقل `/{locale}/u/{username}` وإخفاء التفاصيل الأكاديمية عبر RPC عامة.
- [x] إعدادات الملف: الاسم، النبذة، اللغة، الانتماء، الخصوصية.
- [x] إعدادات العضويات: حفظ العضويات، طلب توثيق الطالب، حالة الطلب.
- [x] إعدادات الحساب: تصدير البيانات JSON، حذف الحساب عبر service role.
- [x] لوحة إدارة أولية: إحصائيات، مراجعة طلبات التوثيق (قبول/رفض + منح الدور)، سجل تدقيق، الأدوار.
- [x] Seed لجامعة حلوان و3 كليات وأقسامها (قابلة للتعديل والإضافة).

### المرحلة الثانية — Profiles & Portfolio

- [x] إعدادات الملف: رفع صورة شخصية وغلاف، المهارات والبرامج، الروابط الخارجية، إعدادات الخصوصية.
- [x] جدول تصنيفات الأعمال الفنية (10 تصنيفات: تصوير، رسم، تصميم جرافيكي، تصميم داخلي، نحت، تصوير فوتوغرافي، فن ثلاثي الأبعاد، رسوم متحركة، حرف فنية، أخرى).
- [x] إدارة الأعمال الفنية: عنوان، وصف، تصنيف، سنة، خامات/أدوات، وسوم، من صورة إلى 6 صور، إنشاء/تعديل/حذف.
- [x] معالجة الصور على الخادم: تحقق من نوع MIME وتوقيع الملف والحجم (5MB)، إعادة ترميز WebP عبر Sharp مع تصحيح الاتجاه وإزالة بيانات EXIF/XMP/IPTC.
- [x] مستويات الخصوصية: عام / غير مدرج / خاص، مع RLS على الجداول وbucket `artworks` خاص وروابط موقعة مؤقتة للصور.
- [x] معرض الأعمال في الملف العام `/{locale}/u/{username}` مع بحث وتصفية بالتصنيف، وصفحة تفصيلية للعمل `/{locale}/artworks/{id}` ورابط مشاركة.
- [x] صفحة إدارة الأعمال في الإعدادات `/{locale}/settings/artworks` مع نماذج إنشاء وتعديل وحذف.
- [x] تحديث تصدير البيانات وحذف الحساب ليشملا الأعمال الفنية وتنظيف ملفات التخزين.

### المرحلة الثالثة — Community

- [x] قاعدة بيانات المجتمع: المنشورات وصورها، التعليقات، الإعجابات، المحفوظات، المتابعات، البلاغات، إجراءات الإشراف، مع RLS كامل ودوال `SECURITY DEFINER` وRPCs للقراءة والتفاعل.
- [x] الصفحة المجتمعية `/{locale}/feed`: أحدث المنشورات، تبويب «أتابعهم»، تصفية حسب التصنيف، بحث، ترقيم صفحات مضبوط (8 منشورات لكل صفحة).
- [x] إنشاء المنشورات وتعديلها وحذفها: نص اختياري مع حتى 4 صور (معالجة Sharp وإعادة ترميز WebP)، تصنيف، ربط بعمل فني من أعمال صاحب المنشور، وخصوصية عام/غير مدرج/خاص.
- [x] صفحة المنشور `/{locale}/feed/{id}` مع التعليقات والإعجاب والحفظ والمشاركة والإبلاغ، ونموذج تعديل `/{locale}/feed/{id}/edit`.
- [x] تفاعلات فورية دون إعادة تحميل الصفحة: الإعجاب، الحفظ، المتابعة، إضافة/حذف التعليقات عبر Server Actions وتحديث الحالة محليًا.
- [x] المتابعة: زر متابعة في بطاقات المنشورات والملف العام مع عدّادات المتابعين.
- [x] صفحة المحفوظات `/{locale}/bookmarks` وبحث موحّد `/{locale}/search` (منشورات، أعمال فنية، أعضاء).
- [x] الإبلاغ عن المنشورات والتعليقات والأعمال والملفات مع منع تكرار البلاغ المفتوح.
- [x] أدوات الإشراف في `/{locale}/admin`: قائمة البلاغات المفتوحة مع معاينة المحتوى وزر التجاهل/الحل/إزالة المحتوى وتسجيل الإجراءات في `moderation_actions` و`audit_logs`.
- [x] bucket خاص `posts` بسياسات وروابط موقعة، وتحديث تصدير البيانات وحذف الحساب ليشملا بيانات المجتمع وتنظيف صور المنشورات.

### المرحلة الرابعة — Launch Preparation

- [x] Content-Security-Policy بآلية nonce و`strict-dynamic` في `proxy.ts` (بدون `unsafe-eval` في الإنتاج)، مع ترويسات أمان إضافية وHSTS للإنتاج في `next.config.ts`.
- [x] تشديد تحقق إعادة التوجيه الداخلي (`isSafeInternalPath`) في callback المصادقة وتسجيل الدخول وإعادة توجيه المسارات المحمية.
- [x] حد المعدل على الخادم لعمليات المصادقة (بحسب IP) وعمليات المجتمع والإعدادات والأعمال والإشراف (بحسب المستخدم).
- [x] سياسات منشورة بالعربية والإنجليزية: الخصوصية `/{locale}/privacy`، شروط الاستخدام `/{locale}/terms`، حقوق النشر `/{locale}/copyright`، الأمان والإبلاغ `/{locale}/safety`، مع روابط في التذييل ونموذج التسجيل ونافذة الإبلاغ.
- [x] اختبارات RLS وصلاحيات قابلة للتنفيذ (`scripts/test-rls.sh` + `supabase/tests/`) تعمل محليًا وفي CI.
- [x] مراقبة: نقطة `/api/health` وسجل أحداث JSON منظّم مع تنقية الحقول الحساسة (`lib/logger.ts`).
- [x] `robots.txt` و`sitemap.xml` ثنائيا اللغة مع استبعاد المسارات الخاصة.
- [x] تحسين الأداء: `decoding="async"` للصور وتحميل كسول للصور المصغرة والمعاينات مع إبقاء صورة العمل الرئيسية فورية.
- [x] أدلة وسكربتات تشغيل: [`docs/OPERATIONS.md`](docs/OPERATIONS.md) (النسخ الاحتياطي/الاستعادة، المراقبة، الاستجابة للحوادث)، [`docs/LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md)، و`scripts/{backup,restore,smoke-test}.sh`.
- [ ] البنود اليدوية قبل الإطلاق العام: تطبيق الترحيلات على Supabase الحقيقي، اختبار التسجيل العام والرفع والإشراف، النسخ الاحتياطي والاستعادة الفعليين، اختبار الهواتف، المراجعة القانونية — تتبّعها في [`docs/LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md).

### المرحلة الخامسة — Community Growth

- [x] قاعدة بيانات التحديات: التحديات، المشاركات، التصويت المحدود، النتائج المسجلة، الإنجازات، وطلبات النقد الفني والملاحظات المنظمة، مع RLS كامل ودوال `SECURITY DEFINER` وRPCs للقراءة والتفاعل والإدارة.
- [x] صفحات التحديات `/{locale}/challenges` و`/{locale}/challenges/new` و`/{locale}/challenges/[id]` و`/{locale}/challenges/[id]/edit`: إنشاء وإدارة التحديات للمشرفين ضمن النطاق، التقديم بسحب/إعادة تقديم، التصويت المحدود بمنع التصويت الذاتي، وإغلاق التحدي وتسجيل الفائزين.
- [x] النقد الفني المنظم على صفحة العمل: فتح طلب نقد وإغلاقه، إضافة نقد محور، تمييز النقد المفيد، حذف النقد من الكاتب أو المشرف.
- [x] شارات الإنجازات في الملف الشخصي عبر `get_user_achievements` (أول مشاركة، مشارك، فائز، نقد مفيد، أول عمل، عمل ضمن معرض).
- [x] المعارض الرقمية `/{locale}/exhibitions` و`/{locale}/exhibitions/new` و`/{locale}/exhibitions/[id]` و`/{locale}/exhibitions/[id]/edit`: تنسيق المشرفين ضمن نطاق الجامعة أو عالميًا، إضافة أعمال عامة فقط، أغلفة بصور موقعة، ودورة حياة مسودة → منشور → مؤرشف → منشور.
- [x] سفراء الأقسام `/{locale}/ambassadors`: دليل عام، تعيين وإلغاء تكليف للمشرفين ضمن نطاق القسم، إلغاء ناعم دون حذف السجل، وعرض شارة السفير وتفاصيل التكليف في الملف الشخصي.
- [x] تحديث الروابط في الترويسة والتذييل و`sitemap.xml`، وتوسيع أهداف البلاغات، وتصدير البيانات وحذف الحساب ليشملا بيانات المرحلة الخامسة.

### المرحلة السادسة — Learning Hub · Marketplace · Collaboration · Events · Art Games

- [x] قاعدة بيانات مركز التعلّم: مسارات التعلّم والدورات والدروس والموارد، الحفظ والتقدّم والتقييمات، مع RLS كامل ودوال `SECURITY DEFINER` وRPCs للقراءة والحفظ والتقدّم والتقييم.
- [x] صفحات التعلّم `/{locale}/learning` و`/{locale}/learning/saved` وإنشاء/تعديل المسارات والدورات والدروس: صلاحيات التأليف للمعلّمين والمشرفين، موارد PDF/صور في bucket خاص `learning` بروابط موقعة، متابعة الإكمال والتقييم، وشارة `learning_contributor`.
- [x] قاعدة بيانات السوق: المنتجات وصورها واستفسارات المشترين (بدون مدفوعات أو طلبات في الإصدار الأول)، وأنواع المنتجات وحالات النشر/النفاد/الأرشفة، وbucket خاص `products`، وربط البلاغات بالمنتجات وأرشفتها عبر `review_report`.
- [x] صفحات السوق `/{locale}/marketplace` و`/{locale}/marketplace/new` و`/{locale}/marketplace/[id]` وتعديلها وواجهة البائع `/{locale}/marketplace/seller/[username]`: نشر المنتجات وإدارتها، إرسال استفسار للبائع دون كشف بيانات خاصة، والإبلاغ عن المنتجات.
- [x] قاعدة بيانات التعاون: المشاريع والمهارات المطلوبة والطلبات والأعضاء، مع RPCs `apply_to_project` و`review_project_application`، ونظام الحالات (مسودة/مفتوح/قيد التنفيذ/مكتمل/ملغى)، ومنح `active_member`.
- [x] صفحات التعاون `/{locale}/collaboration` و`/{locale}/collaboration/new` و`/{locale}/collaboration/[id]` وتعديلها: إنشاء المشاريع، التقديم للانضمام، مراجعة الطلبات وقبولها حتى سعة الأعضاء.
- [x] قاعدة بيانات الفعاليات: الفعاليات ووسائطها وتسجيلات الحضور مع السعة والتحقق من وقت البدء، وbucket خاص `events`، ومنح `event_organizer` و`active_member`.
- [x] صفحات الفعاليات `/{locale}/events` و`/{locale}/events/new` و`/{locale}/events/[id]` وتعديلها: نشر الفعاليات، رفع الوسائط، التسجيل وإلغاء التسجيل، وعرض الحضور للمنظمين.
- [x] الألعاب الفنية الأربع: Color Master وComposition Challenge وShape Puzzle وArt Quiz عبر `/{locale}/games` و`/{locale}/games/[gameKey]`، مع تسجيل النتائج عبر `record_game_score` (0–1000 لكل جولة، حد أقصى 1000)، ولوحة صدارة عامة وخاصة باحترام خصوصية الملفات الشخصية، وإنجازات `game_player` و`game_master`.
- [x] تحديث الترويسة والتذييل و`sitemap.xml` وروابط التنقّل، وتوسيع تصدير البيانات وحذف الحساب وتنظيف التخزين ليشمل `learning` و`products` و`events` وبيانات المرحلة السادسة.

### الخطوة التالية

- **قبل الإطلاق العام:** إكمال البوابات اليدوية في [`docs/LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md) على بيئتي staging والإنتاج (القواعد والصلاحيات، النسخ الاحتياطي والاستعادة، اختبار الهواتف، المراجعة القانونية).
- **بعد الإطلاق:** أي توسعات مستقبلية (مثل مدفوعات السوق أو الطلبات) تتطلب قرارًا صريحًا وتصميمًا منفصلًا قبل التنفيذ.

انظر [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) و [docs/DATABASE.md](docs/DATABASE.md) و [docs/OPERATIONS.md](docs/OPERATIONS.md) للتفاصيل.

---

## الوثائق

- [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) — وثيقة التأسيس وPRD والتصميم التقني وخطة التنفيذ.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — المعمارية الفعلية للكود.
- [`docs/DATABASE.md`](docs/DATABASE.md) — الجداول والسياسات والدوال وطريقة الترحيل.
- [`docs/SECURITY.md`](docs/SECURITY.md) — نموذج التهديد وقائمة الأمان.
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — التشغيل والمراقبة والنسخ الاحتياطي والاستعادة والاستجابة للحوادث.
- [`docs/LAUNCH_CHECKLIST.md`](docs/LAUNCH_CHECKLIST.md) — قائمة الإطلاق والبوابات اليدوية المتبقية.
- [`supabase/tests/README.md`](supabase/tests/README.md) — اختبارات RLS القابلة للتنفيذ.
- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) — دليل المساهمة والتقاليد البرمجية.
- [`AGENTS.md`](AGENTS.md) — تعليمات وكلاء البرمجة.

---

## الرخصة

- الكود: **AGPL-3.0-or-later** (مقترح ومعتمد مبدئيًا، رهن المراجعة القانونية النهائية — القرار المفتوح #7 في وثيقة المنتج).
- الأعمال الفنية المنشورة على المنصة تظل ملكًا لأصحابها.
- لا يجوز استخدام الأعمال في تدريب نماذج الذكاء الاصطناعي أو إعادة بيعها دون موافقة مستقلة وصريحة.
