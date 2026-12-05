"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toBangla } from "@/lib/bangla";
import {
  type AttendanceStatus,
  MONTHS_BN,
  STATUS_SHORT,
  STATUS_STYLE,
  STATUS_LABEL,
  STATUS_LIST,
  dateKey,
  daysInMonth,
  isHolidayDate,
  percentBn,
} from "@/lib/attendance";

export type ReportStudent = {
  id: number;
  name: string;
  roll: string | null;
  class_name: string;
};

type Rec = { student_id: number; attendance_date: string; status: AttendanceStatus };

/**
 * মাসিক হাজিরা ছক — শিক্ষক ও অ্যাডমিন দুই জায়গায় একই কম্পোনেন্ট।
 * ডেটা RLS দিয়ে সীমাবদ্ধ: শিক্ষক শুধু নিজের শ্রেণির রেকর্ডই পায়।
 */
export default function AttendanceMonthReport({
  className,
  students,
  weeklyHolidays,
  holidays,
  todayKey,
}: {
  className: string;
  students: ReportStudent[];
  weeklyHolidays: number[];
  holidays: Record<string, string | null>;
  todayKey: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [year, setYear] = useState(() => Number(todayKey.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(todayKey.slice(5, 7)));
  const [records, setRecords] = useState<Rec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const total = daysInMonth(year, month);
  const days = Array.from({ length: total }, (_, i) => i + 1);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      const from = dateKey(year, month, 1);
      const to = dateKey(year, month, total);
      const all: Rec[] = [];
      // Supabase একবারে সর্বোচ্চ ১০০০ সারি দেয়, তাই পাতা ধরে আনা
      for (let start = 0; start < 20000; start += 1000) {
        const { data, error: err } = await supabase
          .from("attendance_records")
          .select("student_id, attendance_date, status")
          .eq("class_name", className)
          .gte("attendance_date", from)
          .lte("attendance_date", to)
          .order("attendance_date", { ascending: true })
          .order("student_id", { ascending: true })
          .range(start, start + 999);
        if (err) {
          if (!cancelled) setError("হাজিরা লোড করা যায়নি, আবার চেষ্টা করুন।");
          break;
        }
        all.push(...((data || []) as Rec[]));
        if (!data || data.length < 1000) break;
      }
      if (!cancelled) {
        setRecords(all);
        setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [supabase, className, year, month, total]);

  const byStudent = useMemo(() => {
    const m = new Map<number, Map<number, AttendanceStatus>>();
    records.forEach((r) => {
      const day = Number(r.attendance_date.slice(8, 10));
      if (!m.has(r.student_id)) m.set(r.student_id, new Map());
      m.get(r.student_id)!.set(day, r.status);
    });
    return m;
  }, [records]);

  // যেসব দিনে অন্তত একজনের হাজিরা আছে = ক্লাস হয়েছে
  const classDays = useMemo(() => {
    const set = new Set<number>();
    records.forEach((r) => set.add(Number(r.attendance_date.slice(8, 10))));
    return set;
  }, [records]);

  const rows = useMemo(() => {
    return students
      .filter((s) => s.class_name === className)
      .sort((a, b) => {
        const ra = parseInt(a.roll || "", 10);
        const rb = parseInt(b.roll || "", 10);
        if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb;
        return a.name.localeCompare(b.name, "bn");
      })
      .map((s) => {
        const map = byStudent.get(s.id);
        const counts: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, leave: 0 };
        map?.forEach((st) => {
          counts[st] += 1;
        });
        const marked = counts.present + counts.absent + counts.late + counts.leave;
        return { student: s, map, counts, marked };
      });
  }, [students, className, byStudent]);

  function shift(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setMonth(m);
    setYear(y);
  }

  const atCurrent = year === Number(todayKey.slice(0, 4)) && month === Number(todayKey.slice(5, 7));

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => shift(-1)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="আগের মাস"
          >
            ‹
          </button>
          <div className="min-w-36 rounded-xl bg-teal-50 px-4 py-2 text-center text-sm font-bold text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
            {MONTHS_BN[month - 1]} {toBangla(year)}
          </div>
          <button
            onClick={() => shift(1)}
            disabled={atCurrent}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="পরের মাস"
          >
            ›
          </button>
        </div>
        <button
          onClick={() => window.print()}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          প্রিন্ট
        </button>
      </div>

      <div className="hidden print:block">
        <h2 className="text-lg font-bold">
          {className} শ্রেণি · মাসিক হাজিরা · {MONTHS_BN[month - 1]} {toBangla(year)}
        </h2>
      </div>

      <div className="no-print flex flex-wrap gap-2 text-[11px]">
        {STATUS_LIST.map((st) => (
          <span key={st} className={`rounded-full px-2.5 py-1 font-semibold ${STATUS_STYLE[st].chip}`}>
            {STATUS_SHORT[st]} = {STATUS_LABEL[st]}
          </span>
        ))}
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          ছাই রঙ = ছুটির দিন
        </span>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="min-w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60">
                <th className="sticky left-0 z-10 min-w-40 bg-slate-50 px-3 py-2 text-left font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  শিক্ষার্থী
                </th>
                {days.map((d) => {
                  const key = dateKey(year, month, d);
                  const hol = isHolidayDate(key, weeklyHolidays, holidays).holiday;
                  return (
                    <th
                      key={d}
                      className={`px-1 py-2 text-center font-semibold ${
                        hol ? "bg-slate-200/70 text-slate-400 dark:bg-slate-700/50" : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {toBangla(d)}
                    </th>
                  );
                })}
                <th className="px-2 py-2 text-center font-bold text-emerald-700">উ</th>
                <th className="px-2 py-2 text-center font-bold text-red-700">অ</th>
                <th className="px-2 py-2 text-center font-bold text-amber-600">বি</th>
                <th className="px-2 py-2 text-center font-bold text-sky-700">ছু</th>
                <th className="px-2 py-2 text-center font-bold text-slate-700 dark:text-slate-200">%</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ student, map, counts, marked }) => (
                <tr key={student.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="sticky left-0 z-10 bg-white px-3 py-1.5 font-semibold text-slate-800 dark:bg-slate-900 dark:text-slate-100">
                    <span className="mr-1.5 text-slate-400">{student.roll ? toBangla(student.roll) : ""}</span>
                    {student.name}
                  </td>
                  {days.map((d) => {
                    const key = dateKey(year, month, d);
                    const hol = isHolidayDate(key, weeklyHolidays, holidays).holiday;
                    const st = map?.get(d);
                    return (
                      <td
                        key={d}
                        className={`px-0.5 py-1 text-center ${hol ? "bg-slate-100 dark:bg-slate-800/60" : ""}`}
                      >
                        {st ? (
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold ${STATUS_STYLE[st].chip}`}
                          >
                            {STATUS_SHORT[st]}
                          </span>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700">{hol || !classDays.has(d) ? "" : "·"}</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2 text-center font-bold text-emerald-700">{toBangla(counts.present)}</td>
                  <td className="px-2 text-center font-bold text-red-700">{toBangla(counts.absent)}</td>
                  <td className="px-2 text-center font-bold text-amber-600">{toBangla(counts.late)}</td>
                  <td className="px-2 text-center font-bold text-sky-700">{toBangla(counts.leave)}</td>
                  <td className="px-2 text-center font-bold text-slate-700 dark:text-slate-200">
                    {percentBn(counts.present + counts.late, marked)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="no-print text-[11px] text-slate-400">
        উপস্থিতির হারে বিলম্বে আসাকেও উপস্থিত গণ্য করা হয়েছে। যে দিন হাজিরা তোলা হয়নি সে দিন ফাঁকা থাকে।
      </p>
    </div>
  );
}
