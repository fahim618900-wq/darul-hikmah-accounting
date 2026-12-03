import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 text-6xl font-extrabold text-teal-700 dark:text-teal-400">
          404
        </div>
        <h2 className="mb-2 text-xl font-bold text-slate-900 dark:text-white">
          পেজটি খুঁজে পাওয়া যায়নি
        </h2>
        <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
          আপনি যে পেজটি খুঁজছেন সেটি নেই, সরানো হয়েছে, অথবা লিংকটি ভুল।
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href="/dashboard"
            className="flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            ড্যাশবোর্ডে যান
          </Link>
          <Link
            href="/login"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            লগইন পেজ
          </Link>
        </div>
      </div>
    </div>
  );
}
