"use client";

import { useEffect } from "react";
import Link from "next/link";

type ErrorViewProps = {
  error: Error & { digest?: string };
  reset: () => void;
  /** true হলে পুরো স্ক্রিন না নিয়ে লেআউটের ভেতরে ছোট করে দেখায় */
  compact?: boolean;
};

export default function ErrorView({ error, reset, compact = false }: ErrorViewProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      className={`flex items-center justify-center bg-slate-50 p-4 dark:bg-slate-950 ${
        compact ? "min-h-[60vh]" : "min-h-screen"
      }`}
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <svg
            className="h-8 w-8 text-red-600 dark:text-red-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>

        <h2 className="mb-2 text-xl font-bold text-slate-900 dark:text-white">
          কিছু একটা সমস্যা হয়েছে
        </h2>
        <p className="mb-1 text-sm text-slate-600 dark:text-slate-400">
          পেজটি লোড করার সময় একটি ত্রুটি ঘটেছে। আপনার কোনো ডেটা মুছে যায়নি।
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-500">
          আবার চেষ্টা করুন, সমস্যা থাকলে Admin-কে জানান।
        </p>

        {error.digest && (
          <p className="mt-3 inline-block rounded-lg bg-slate-100 px-3 py-1 font-mono text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            ত্রুটি কোড: {error.digest}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            আবার চেষ্টা করুন
          </button>
          <Link
            href="/dashboard"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            ড্যাশবোর্ডে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
