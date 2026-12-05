"use client";

import { useRouter } from "next/navigation";
import { shiftDate } from "@/lib/attendance";

export default function DateFilter({ date, today }: { date: string; today: string }) {
  const router = useRouter();
  const go = (d: string) => router.push(`/admin/attendance?date=${d}`);
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => go(shiftDate(date, -1))}
        aria-label="আগের দিন"
        className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 text-lg font-bold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
      >
        ‹
      </button>
      <input
        type="date"
        value={date}
        max={today}
        onChange={(e) => e.target.value && go(e.target.value)}
        className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
      />
      <button
        onClick={() => go(shiftDate(date, 1))}
        disabled={date >= today}
        aria-label="পরের দিন"
        className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 text-lg font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
      >
        ›
      </button>
      {date !== today && (
        <button
          onClick={() => go(today)}
          className="h-10 shrink-0 rounded-xl bg-teal-50 px-3 text-xs font-bold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
        >
          আজ
        </button>
      )}
    </div>
  );
}
