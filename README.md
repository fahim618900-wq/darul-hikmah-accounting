<!--
  Darul Hikmah Model Madrasa — Accounting & Management System
  Documentation: Bengali
-->

<div align="center">

# দারুল হিকমাহ মডেল মাদ্রাসা
### সমন্বিত হিসাব ও প্রতিষ্ঠান ব্যবস্থাপনা সিস্টেম

**শিক্ষার্থী • বেতন • রসিদ • আয়-ব্যয় • হাজিরা • রিপোর্ট**

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Database-Supabase-3ecf8e?logo=supabase)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/License-Proprietary-lightgrey)](#লাইসেন্স)

**প্রতিষ্ঠান:** দারুল হিকমাহ মডেল মাদ্রাসা, ফুলপুর, ময়মনসিংহ  
**রিপোজিটরি:** [darul-hikmah-accounting](https://github.com/fahim618900-wq/darul-hikmah-accounting)

</div>

---

## পরিচিতি

দারুল হিকমাহ মডেল মাদ্রাসার দৈনন্দিন প্রশাসনিক ও আর্থিক কাজ সহজ, স্বচ্ছ এবং সুশৃঙ্খলভাবে পরিচালনার জন্য তৈরি একটি ওয়েবভিত্তিক ব্যবস্থাপনা সফটওয়্যার।

একই প্ল্যাটফর্মে শিক্ষার্থীর তথ্য, ভর্তি, মাসিক বেতন, পেমেন্ট রসিদ, আয়-ব্যয়, ইভেন্ট ফি, শিক্ষক, হাজিরা এবং বিভিন্ন রিপোর্ট পরিচালনা করা যায়। বাংলা ইন্টারফেস ও মোবাইল-উপযোগী ডিজাইনের কারণে কম্পিউটার এবং স্মার্টফোন—দুই মাধ্যমেই ব্যবহার করা যায়।

> এটি প্রতিষ্ঠানের নিজস্ব ব্যবস্থাপনার জন্য তৈরি একটি কাস্টম সফটওয়্যার। এটি কোনো সাধারণ হিসাবের টেমপ্লেট নয়।

## প্রধান সুবিধাসমূহ

| বিভাগ | সুবিধা |
|---|---|
| শিক্ষার্থী | ভর্তি, প্রোফাইল, শ্রেণি, সেকশন, রোল ও স্বয়ংক্রিয় Student ID |
| বেতন | মাসিক ফি, ছাড়, আংশিক পেমেন্ট, অগ্রিম জমা ও বকেয়া |
| রসিদ | স্বতন্ত্র রসিদ নম্বর, A5 প্রিন্ট/PDF এবং পেমেন্টের বিবরণ |
| হিসাব | আয়, ব্যয়, খাত ও লেনদেন ব্যবস্থাপনা |
| ইভেন্ট | ইভেন্ট তৈরি, শ্রেণি/শিক্ষার্থীভিত্তিক ফি ও আদায় |
| হাজিরা | শিক্ষকভিত্তিক শ্রেণি বরাদ্দ, দৈনিক হাজিরা ও মাসিক রিপোর্ট |
| রিপোর্ট | বেতন, আয়-ব্যয়, লেনদেন, শিক্ষার্থী ও ইভেন্ট রিপোর্ট |
| প্রশাসন | ব্যবহারকারী অনুমোদন, ভূমিকা, Hold, অডিট লগ ও মাস লক |
| অভিজ্ঞতা | মোবাইল-ফ্রেন্ডলি UI, PWA সুবিধা ও সফল কাজের ভিজ্যুয়াল ফিডব্যাক |

## প্রযুক্তি

| প্রযুক্তি | ব্যবহার |
|---|---|
| Next.js 14 (App Router) | অ্যাপ্লিকেশন ও রাউটিং |
| React 18 | ইউজার ইন্টারফেস |
| TypeScript | টাইপ-নিরাপদ ডেভেলপমেন্ট |
| Tailwind CSS 3 | রেসপনসিভ ডিজাইন |
| Supabase | PostgreSQL ডেটাবেজ, Auth, RLS ও Database Functions |
| Lucide React | SVG আইকন |
| Recharts | প্রয়োজনীয় ডেটা ভিজ্যুয়ালাইজেশন |
| Vercel | হোস্টিং ও ডিপ্লয়মেন্ট |
| GitHub Actions | স্বয়ংক্রিয় ব্যাকআপ ও Keep-alive workflow |

## সিস্টেম আর্কিটেকচার

```text
ব্যবহারকারী (মোবাইল / কম্পিউটার)
              │
              ▼
       Next.js Web App
              │
              ▼
       Supabase Services
        ├── Authentication
        ├── PostgreSQL
        ├── Row Level Security
        ├── Database Functions
        └── Triggers
              │
              ▼
       নিরাপদ ডেটা সংরক্ষণ

GitHub ──► Source Code ও Version Control
   │
   └─────► GitHub Actions ──► Backup / Keep-alive

Vercel ──► Web App Hosting ও Deployment
```

## সফটওয়্যারের মডিউল

### ১. ড্যাশবোর্ড
- প্রতিষ্ঠানের গুরুত্বপূর্ণ হিসাব ও কার্যক্রমের সারাংশ।
- শিক্ষার্থী, আদায়, বকেয়া এবং লেনদেন-সংক্রান্ত তথ্য।
- নোটিফিকেশন ও দ্রুত নেভিগেশন।

### ২. শিক্ষার্থী ও ভর্তি ব্যবস্থাপনা
- নতুন শিক্ষার্থী ভর্তি, তথ্য সম্পাদনা ও প্রোফাইল দেখা।
- নাম, Student ID, রোল ও অভিভাবকের তথ্য দিয়ে খোঁজা।
- শ্রেণি ও শিক্ষার্থীর অবস্থা অনুযায়ী ফিল্টার।
- ভর্তি তারিখ অনুযায়ী ফি গণনার ভিত্তি নির্ধারণ।
- নতুন ভর্তির বছরের ভিত্তিতে স্বয়ংক্রিয় Student ID।
- শ্রেণিভিত্তিক সক্রিয় শিক্ষার্থীর জন্য স্বয়ংক্রিয় রোল বরাদ্দ।
- শিক্ষার্থী তালিকা প্রিন্ট এবং ID Card ব্যবস্থাপনা।

### ৩. মাসিক বেতন ও পেমেন্ট
- শিক্ষার্থীর নির্ধারিত মাসিক ফি ও ছাড় অনুযায়ী হিসাব।
- আংশিক পেমেন্ট এবং একাধিক পেমেন্ট রেকর্ড।
- অগ্রিম জমা ও বকেয়ার হিসাব।
- ভর্তি হওয়ার মাসের আগে কোনো মাসের বেতন প্রাপ্য হিসেবে গণনা না করা।
- Paid, Partial ও Unpaid অবস্থা দেখা।
- পেমেন্টের তারিখ, মাধ্যম, পরিমাণ ও রসিদ নম্বর সংরক্ষণ।

### ৪. রসিদ ব্যবস্থাপনা
- পেমেন্টের জন্য স্বতন্ত্র রসিদ নম্বর।
- A5 মাপের প্রিন্ট-উপযোগী রসিদ।
- বাংলা অঙ্ক ও কথায় টাকার পরিমাণ।
- প্রিন্ট অথবা PDF হিসেবে সংরক্ষণ।
- রসিদে শিক্ষার্থী, শ্রেণি, পেমেন্ট ও গ্রহণকারীর তথ্য।
- রিপোর্ট পেজ থেকে রসিদ নম্বর দিয়ে পেমেন্টের তথ্য খোঁজা।

### ৫. আয়-ব্যয় ও লেনদেন
- আয়ের খাত ও ব্যয়ের খাত পরিচালনা।
- তারিখ, পরিমাণ, বিবরণ এবং পেমেন্ট মাধ্যমসহ এন্ট্রি।
- নগদ, বিকাশ, নগদ (Nagad), ব্যাংকসহ সমর্থিত মাধ্যম।
- লেনদেনের সম্মিলিত রিপোর্ট।

### ৬. ইভেন্ট ও ইভেন্ট ফি
- নতুন ইভেন্ট তৈরি ও ব্যবস্থাপনা।
- সব শিক্ষার্থী, নির্দিষ্ট শ্রেণি অথবা নির্বাচিত শিক্ষার্থীর জন্য ফি নির্ধারণ।
- একই ফি অথবা শ্রেণিভেদে আলাদা ফি।
- শিক্ষার্থীভিত্তিক ছাড়, আদায় ও বকেয়া।
- ইভেন্ট পেমেন্টের রসিদ ও রিপোর্ট।

### ৭. শিক্ষক প্যানেল ও হাজিরা
- শিক্ষক নিবন্ধন/আবেদন এবং Admin-এর অনুমোদন।
- Admin কর্তৃক শিক্ষককে এক বা একাধিক শ্রেণি বরাদ্দ।
- শিক্ষক নিজের বরাদ্দকৃত শ্রেণির শিক্ষার্থী দেখতে ও অনুমোদিত কাজ করতে পারেন।
- দৈনিক হাজিরা: উপস্থিত, অনুপস্থিত, বিলম্বে ও ছুটি।
- হাজিরার সঙ্গে ঐচ্ছিক নোট।
- ভবিষ্যৎ তারিখে হাজিরা দেওয়া যায় না।
- শ্রেণিভিত্তিক দৈনিক অবস্থা ও মাসিক হাজিরা রিপোর্ট।
- অনুপস্থিত শিক্ষার্থীর তালিকা এবং প্রাসঙ্গিক নোটিফিকেশন।
- অভিভাবকের সঙ্গে যোগাযোগের জন্য SMS/WhatsApp-এ বার্তা পাঠানোর সুবিধা যেখানে অ্যাপ/ডিভাইস সমর্থন করে।

### ৮. রিপোর্ট
বর্তমানে রিপোর্ট মডিউলে রয়েছে:

1. বেতন আদায় রিপোর্ট
2. আয়-ব্যয় রিপোর্ট
3. লেনদেন রিপোর্ট
4. শিক্ষার্থী রিপোর্ট
5. ইভেন্ট ফি রিপোর্ট

এছাড়াও তারিখ, মাস, বছর ও প্রাসঙ্গিক ফিল্টার এবং প্রিন্ট সুবিধা রয়েছে। রসিদ নম্বর দিয়ে পেমেন্ট অনুসন্ধানও করা যায়।

### ৯. Admin ও নিরাপত্তা ব্যবস্থাপনা
- ব্যবহারকারীর আবেদন অনুমোদন ও Role নির্ধারণ।
- কর্মচারীর অ্যাকাউন্ট Hold/সক্রিয় করার ব্যবস্থা।
- শিক্ষক ব্যবস্থাপনা ও শ্রেণি বরাদ্দ।
- Audit Log-এ গুরুত্বপূর্ণ পরিবর্তনের রেকর্ড।
- মাস বন্ধ করে নির্দিষ্ট সময়ের হিসাব পরিবর্তন সীমিত করা।
- প্রয়োজনীয় প্রশাসনিক সেটিংস।
- অনুমোদন ও Role অনুযায়ী পেজ এবং ডেটা অ্যাক্সেস।

## ব্যবহারকারীর ভূমিকা

| Role | সাধারণ কাজ |
|---|---|
| **Admin** | পূর্ণ প্রশাসনিক নিয়ন্ত্রণ, ব্যবহারকারী, সেটিংস ও রিপোর্ট |
| **Accountant** | আর্থিক কার্যক্রম, শিক্ষার্থী ও সংশ্লিষ্ট রিপোর্ট |
| **Viewer** | অনুমোদিত তথ্য দেখা |
| **Teacher** | বরাদ্দকৃত শ্রেণি, শিক্ষার্থী ও হাজিরা-সংক্রান্ত কাজ |
| **Pending** | Admin-এর অনুমোদনের অপেক্ষায় |
| **Held** | Admin কর্তৃক সাময়িকভাবে সীমাবদ্ধ অ্যাকাউন্ট |

প্রকৃত অনুমতি নির্ধারিত হয় অ্যাপের Role-check, Supabase Row Level Security (RLS) এবং Database Function-এর মাধ্যমে। শুধু UI-তে কোনো মেনু লুকানোই নিরাপত্তার একমাত্র ব্যবস্থা নয়।

## ডেটাবেজ ও নিরাপত্তা

Supabase PostgreSQL ডেটাবেজে প্রতিষ্ঠানের তথ্য সংরক্ষিত হয়। প্রকল্পে ব্যবহৃত গুরুত্বপূর্ণ ডেটা-সত্তার মধ্যে রয়েছে:

- `profiles` — ব্যবহারকারী ও Role
- `students` — শিক্ষার্থীর তথ্য
- `fee_payments` — মাসিক বেতন পেমেন্ট
- `incomes` / `expenses` — আয় ও ব্যয়
- `income_categories` / `expense_categories` — হিসাবের খাত
- `audit_logs` — পরিবর্তনের ইতিহাস
- `closed_months` — বন্ধ করা হিসাবের মাস
- `student_attendance` — শিক্ষার্থীর হাজিরা
- `app_notifications` — ব্যবহারকারীভিত্তিক নোটিফিকেশন
- ইভেন্ট ও ইভেন্ট ফি-সংক্রান্ত টেবিলসমূহ

**নিরাপত্তা-সংক্রান্ত নোট**
- Supabase RLS ও Database Function দিয়ে ডেটা অ্যাক্সেস নিয়ন্ত্রণ করা হয়।
- সার্ভার ও ব্রাউজারের Supabase client আলাদা রাখা হয়েছে।
- `.env.local`, API secret এবং Service Role Key কখনো GitHub-এ প্রকাশ করবেন না।
- Production-এ শক্তিশালী পাসওয়ার্ড, সীমিত অনুমতি এবং নিয়মিত ব্যাকআপ ব্যবহার করুন।
- Keep-alive workflow থাকলেই Supabase-এর Free Plan সব সময় সচল থাকবে—এমন নিশ্চয়তা নেই।

## প্রজেক্টের ফোল্ডার কাঠামো

```text
darul-hikmah-accounting/
├── app/
│   ├── admin/              # প্রশাসনিক প্যানেল
│   ├── auth/               # Authentication callback
│   ├── dashboard/          # মূল হিসাব ও ব্যবস্থাপনা
│   │   ├── students/       # শিক্ষার্থী ও ID Card
│   │   ├── fees/           # বেতন ও রসিদ
│   │   ├── fees-status/    # Paid / Unpaid
│   │   ├── income/         # আয়
│   │   ├── expenses/       # ব্যয়
│   │   ├── events/         # ইভেন্ট ফি
│   │   └── reports/        # রিপোর্ট
│   ├── student/            # শিক্ষার্থী পোর্টাল
│   ├── teacher/             # শিক্ষক প্যানেল
│   └── components/         # পুনর্ব্যবহারযোগ্য UI
├── lib/
│   ├── supabase/           # Supabase client ও session
│   ├── financial.ts        # আর্থিক হিসাবের সহায়ক ফাংশন
│   └── attendance.ts       # হাজিরা-সংক্রান্ত ফাংশন
├── public/                 # আইকন, PWA ও static assets
├── supabase/
│   └── migrations/         # Database migration
├── .github/
│   └── workflows/          # Backup ও Keep-alive
├── middleware.ts
├── package.json
├── schema.sql
├── roles.sql
└── README.md
```

## লোকাল ডেভেলপমেন্ট সেটআপ

### প্রয়োজনীয় সফটওয়্যার
- Node.js (প্রস্তাবিত: Node.js 20 বা 22 LTS)
- npm
- Git
- Supabase Project
- GitHub ও Vercel অ্যাকাউন্ট (ডিপ্লয় করতে চাইলে)

### ১. রিপোজিটরি ক্লোন

```bash
git clone https://github.com/fahim618900-wq/darul-hikmah-accounting.git
cd darul-hikmah-accounting
npm install
```

### ২. Environment Variables

প্রকল্পের রুটে `.env.local` নামে ফাইল তৈরি করুন:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

প্রকৃত Supabase Project URL এবং Publishable/Anon Key Supabase Dashboard থেকে নিন। কোনো Secret Key এখানে বা GitHub-এ প্রকাশ করবেন না।

### ৩. ডেটাবেজ প্রস্তুত

- Supabase-এ একটি Project তৈরি করুন।
- প্রকল্পের বর্তমান ডেটাবেজ কাঠামো অনুযায়ী SQL প্রস্তুত করুন।
- নতুন ইনস্টলেশনে প্রয়োজনীয় schema/roles এবং `supabase/migrations/`-এর migration ফাইলগুলো তাদের নির্ভরতা ও ক্রমানুসারে প্রয়োগ করুন।
- আগে থেকে ব্যবহৃত Production Database-এ কোনো SQL চালানোর আগে Backup নিন এবং migration ইতিমধ্যে প্রয়োগ হয়েছে কি না যাচাই করুন।

### ৪. Development Server চালু

```bash
npm run dev
```

ব্রাউজারে খুলুন: [http://localhost:3000](http://localhost:3000)

### ৫. Production Build যাচাই

```bash
npm run build
npm run start
```

## Deployment

এই প্রজেক্ট GitHub Repository-এর সঙ্গে Vercel যুক্ত করে Deploy করার উপযোগী।

1. Vercel-এ GitHub দিয়ে Sign in করুন।
2. `darul-hikmah-accounting` Repository Import করুন।
3. Project Settings → Environment Variables-এ প্রয়োজনীয় Supabase variable যোগ করুন।
4. Framework হিসেবে Next.js শনাক্ত হয়েছে কি না দেখুন।
5. Deploy করুন এবং Build Log যাচাই করুন।

GitHub-এর `main` branch-এ পরিবর্তন Push করলে সংযুক্ত Vercel Project-এ স্বয়ংক্রিয় Deployment শুরু হতে পারে—এটি Vercel-এর Git Integration কনফিগারেশনের ওপর নির্ভরশীল।

## স্বয়ংক্রিয় Backup ও Keep-alive

Repository-তে দুটি GitHub Actions workflow রয়েছে:

| Workflow | কাজ |
|---|---|
| `backup.yml` | Supabase থেকে Database Roles, Schema ও Data dump করে Repository-তে সংরক্ষণের চেষ্টা করে |
| `keep-alive.yml` | Supabase-এর `keep_alive` টেবিলে নির্ধারিত সময়ে ping পাঠায় |

Workflow চালাতে GitHub Repository-এর Actions Secrets-এ প্রয়োজনীয় মান যুক্ত থাকতে হবে:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_DB_URL`

**গুরুত্বপূর্ণ:** Backup workflow সফল হচ্ছে কি না Actions → Workflow runs-এ নিয়মিত যাচাই করুন। একই Repository-তে Database dump রাখলে সংবেদনশীল তথ্য প্রকাশের ঝুঁকি থাকে। Repository Private রাখুন, অ্যাক্সেস সীমিত করুন এবং ব্যাকআপের নিরাপত্তা নিশ্চিত করুন। Keep-alive কোনো Free Plan uptime guarantee নয়।

## PWA ও মোবাইল ব্যবহার

প্রকল্পে Web App Manifest, অ্যাপ আইকন, Service Worker এবং Offline fallback page রয়েছে। সমর্থিত ব্রাউজারে সাইটটি Home Screen-এ ইনস্টল করা যেতে পারে। Offline fallback থাকলেও ডেটাবেজ-নির্ভর সব কাজ ইন্টারনেট ছাড়া চলবে—এমন নয়।

## রক্ষণাবেক্ষণ নির্দেশনা

- নিয়মিত Vercel Build ও Runtime Logs দেখুন।
- Supabase Database Backup তৈরি ও Restore পরীক্ষা করুন।
- GitHub Actions-এর ব্যর্থ Workflow দ্রুত যাচাই করুন।
- নতুন Migration চালানোর আগে Production Backup নিন।
- Role ও RLS Policy পরিবর্তনের পর প্রতিটি ব্যবহারকারী-ভূমিকা দিয়ে পরীক্ষা করুন।
- হিসাবের মাস বন্ধ করার আগে সংশ্লিষ্ট রিপোর্ট মিলিয়ে নিন।

## ডেভেলপমেন্ট ও অবদান

এই Repository প্রতিষ্ঠানের নিজস্ব ব্যবস্থাপনা সফটওয়্যার। অনুমোদন ছাড়া Production Database, Environment Variables, Authentication Policy বা Deployment Configuration পরিবর্তন করবেন না।

Bug বা উন্নয়ন-সংক্রান্ত প্রস্তাব জানাতে Repository-তে Issue তৈরি করা যেতে পারে।

## প্রকল্পের তথ্য

| বিষয় | তথ্য |
|---|---|
| প্রকল্প | দারুল হিকমাহ মডেল মাদ্রাসা — হিসাব ব্যবস্থাপনা |
| প্রতিষ্ঠান | দারুল হিকমাহ মডেল মাদ্রাসা |
| অবস্থান | ফুলপুর, ময়মনসিংহ, বাংলাদেশ |
| Repository | [GitHub](https://github.com/fahim618900-wq/darul-hikmah-accounting) |
| প্রযুক্তি | Next.js, React, TypeScript, Supabase |
| Documentation & Development | আবদুল্লাহ ফাহিম |

## লাইসেন্স

এই সফটওয়্যার দারুল হিকমাহ মডেল মাদ্রাসার নিজস্ব ব্যবস্থাপনার জন্য তৈরি। লিখিত অনুমতি ছাড়া এর সোর্স কোড, ব্র্যান্ডিং বা সংশ্লিষ্ট উপাদান পুনর্বিতরণ বা বাণিজ্যিকভাবে ব্যবহার করা যাবে না।

---

<div align="center">

**দারুল হিকমাহ মডেল মাদ্রাসা**  
_সুশৃঙ্খল ব্যবস্থাপনা, স্বচ্ছ হিসাব ও উন্নত শিক্ষা-পরিবেশের লক্ষ্যে।_

</div>
