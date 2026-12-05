"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toBangla } from "@/lib/bangla";
import AttendanceMonthReport from "@/app/components/attendance-month-report";
import {
  absentMessage,
  addDays,
  formatDateLongBn,
  formatDateShortBn,
  isHolidayDate,
  percentBn,
  smsLink,
  whatsappLink,
  WEEKDAYS_BN,
} from "@/lib/attendance";

type Student = {
  id: number;
  name: string;
  roll: string | null;
  class_name: string;
  guardian_name: string | null;
  guardian_phone: string | null;
};
type SessionRow = {
  class_name: string;
  taken_by: string | null;
  taken_at: string;
  present_count: number;
  absent_count: number;
  late_count: number;
  leave_count: number;
  total_count: number;
};
type AbsentRecord = { student_id: number; class_name: string; status: string; note: string | null };

export default function AdminAttendanceClient({
  date,
  today,
  classes,
  students,
  teachersByClass,
  sessions,
  takerNames,
  absentRecords,
  holidays,
  weekly,
  deadline,
  initialClass,
  initialView,
}: {
  date: string;
  today: string;
  classes: string[];
  students: Student[];
  teachersByClass: Record<string, string[]>;
  sessions: SessionRow[];
  takerNames: Record<string, string>;
  absentRecords: AbsentRecord[];
  holidays: Record<string, string | null>;
  weekly: number[];
  deadline: string;
  initialClass: string;
  initialView: "day" | "month";
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"day" | "month" | "holidays">(initialView);
  const [reportClass, setReportClass] = useState(initialClass);
  const [hDate, setHDate] = useState("");
  const [hReason, setHReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const holiday = isHolidayDate(date, weekly, holidays);
  const sessionByClass = useMemo(() => new Map(sessions.map((s) => [s.class_name, s])), [sessions]);
  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const countByClass = useMemo(() => {
    const m = new Map<string, number>();
    students.forEach((s) => m.set(s.class_name, (m.get(s.class_name) || 0) + 1));
    return m;
  }, [students]);

  // আজকের সময়সীমা পার হয়েছে কিনা (ঢাকার সময়)
  const pastDeadline = useMemo(() => {
    if (date < today) return true;
    const now = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
    return now >= deadline.padStart(5, "0");
  }, [date, today, deadline]);

  const rows = classes.map((c) => {
    const s = sessionByClass.get(c);
    const hasTeacher = (teachersByClass[c] || []).length > 0;
    const total = countByClass.get(c) || 0;
    let state: "taken" | "missing" | "waiting" | "holiday" | "noteacher" | "empty";
    if (holiday.holiday) state = "holiday";
    else if (s) state = "taken";
    else if (total === 0) state = "empty";
    else if (!hasTeacher) state = "noteacher";
    else state = pastDeadline ? "missing" : "waiting";
    return { c, s, state, total, teachers: teachersByClass[c] || [] };
  });

  const missingCount = rows.filter((r) => r.state === "missing").length;
  const takenCount = rows.filter((r) => r.state === "taken").length;
  const totalAbsent = rows.reduce((sum, r) => sum + (r.s?.absent_count || 0), 0);

  const absentByClass = useMemo(() => {
    const m = new Map<string, { student: Student; note: string | null }[]>();
    absentRecords.forEach((r) => {
      const st = studentById.get(r.student_id);
      if (!st) return;
      const arr = m.get(r.class_name) || [];
      arr.push({ student: st, note: r.note });
      m.set(r.class_name, arr);
    });
    return m;
  }, [absentRecords, studentById]);

  function goDate(next: string) {
    const params = new URLSearchParams();
    params.set("date", next);
    router.push(`/admin/attendance?${params.toString()}`);
  }

  async function addHoliday() {
    if (!hDate) {
      setMsg("তারিখ বাছাই করুন");
      return;
    }
    setBusy(true);
    setMsg("");
    const { error } = await supabase
      .from("attendance_holidays")
      .upsert({ holiday_date: hDate, reason: hReason.trim() || null });
    setBusy(false);
    if (error) {
      setMsg("ছুটি যোগ করা যায়নি: " + error.message);
      return;
    }
    setHDate("");
    setHReason("");
    router.refresh();
  }

  async function removeHoliday(d: string) {
    if (!window.confirm(`${formatDateShortBn(d)} তারিখের ছুটি বাতিল করবেন?`)) return;
    setBusy(true);
    const { error } = await supabase.from("attendance_holidays").delete().eq("holiday_date", d);
    setBusy(false);
    if (error) {
      setMsg("ছুটি বাতিল করা যায়নি: " + error.message);
      return;
    }
    router.refresh();
  }

  const reportStudents = students.map((s) => ({ id: s.id, name: s.name, roll: s.roll, class_name: s.class_name }));
  const holidayList = Object.entries(holidays).sort((a, b) => (a[0] < b[0] ? 1 : -1));

  const stateBadge: Record<string, { text: string; cls: string }> = {
    taken: { text: "তোলা হয়েছে", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
    missing: { text: "তোলা হয়নি", cls: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
    waiting: { text: "সময় আছে", cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
    holiday: { text: "ছুটি", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
    noteacher: { text: "শিক্ষক বরাদ্দ নেই", cls: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300" },
    empty: { text: "শিক্ষার্থী নেই", cls: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" },
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
        {([
          ["day", "দৈনিক অবস্থা"],
          ["month", "মাসিক রিপোর্ট"],
          ["holidays", "ছুটির দিন"],
        ] as const).map(([v, label]) => (
          <button
            key={v}
            onClick={() => setTab(v)}
            className={`flex-1 rounded-full px-3 py-2 text-sm font-bold transition ${
              tab === v
                ? "bg-white text-teal-800 shadow-sm dark:bg-slate-700 dark:text-teal-200"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "day" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">{formatDateLongBn(date)}</div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => goDate(addDays(date, -1))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                aria-label="আগের দিন"
              >
                ‹
              </button>
              <input
                type="date"
                value={date}
                max={today}
                onChange={(e) => e.target.value && goDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                onClick={() => goDate(addDays(date, 1))}
                disabled={date >= today}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
                aria-label="পরের দিন"
              >
                ›
              </button>
              {date !== today && (
                <button
                  onClick={() => goDate(today)}
                  className="rounded-xl bg-teal-50 px-3 py-2 text-sm font-bold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                >
                  আজ
                </button>
              )}
            </div>
          </div>

          {holiday.holiday ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              এই দিনটি ছুটির দিন ({holiday.reason})।
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-emerald-50 p-3 text-center dark:bg-emerald-900/20">
                <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">{toBangla(takenCount)}</div>
                <div className="text-[11px] font-semibold text-emerald-700/80 dark:text-emerald-300/80">শ্রেণির হাজিরা তোলা</div>
              </div>
              <div className="rounded-2xl bg-red-50 p-3 text-center dark:bg-red-900/20">
                <div className="text-xl font-extrabold text-red-700 dark:text-red-300">{toBangla(missingCount)}</div>
                <div className="text-[11px] font-semibold text-red-700/80 dark:text-red-300/80">হাজিরা তোলা হয়নি</div>
              </div>
              <div className="rounded-2xl bg-amber-50 p-3 text-center dark:bg-amber-900/20">
                <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300">{toBangla(totalAbsent)}</div>
                <div className="text-[11px] font-semibold text-amber-700/80 dark:text-amber-300/80">মোট অনুপস্থিত</div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2 text-left font-bold">শ্রেণি</th>
                  <th className="px-3 py-2 text-left font-bold">শিক্ষক</th>
                  <th className="px-3 py-2 text-center font-bold">অবস্থা</th>
                  <th className="px-3 py-2 text-center font-bold">উপস্থিত</th>
                  <th className="px-3 py-2 text-center font-bold">অনুপস্থিত</th>
                  <th className="px-3 py-2 text-center font-bold">বিলম্বে</th>
                  <th className="px-3 py-2 text-center font-bold">ছুটি</th>
                  <th className="px-3 py-2 text-center font-bold">হার</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ c, s, state, total, teachers }) => (
                  <tr key={c} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white">
                      {c}
                      <span className="ml-1.5 text-xs font-normal text-slate-400">({toBangla(total)} জন)</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {teachers.length ? teachers.join(", ") : "—"}
                      {takerNames[c] && s && (
                        <div className="text-[11px] text-slate-400">
                          হাজিরা নিয়েছেন: {takerNames[c]}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${stateBadge[state].cls}`}>
                        {stateBadge[state].text}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-emerald-700">{s ? toBangla(s.present_count) : "—"}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-red-700">{s ? toBangla(s.absent_count) : "—"}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-amber-600">{s ? toBangla(s.late_count) : "—"}</td>
                    <td className="px-3 py-2.5 text-center font-bold text-sky-700">{s ? toBangla(s.leave_count) : "—"}</td>
                    <td className="px-3 py-2.5 text-center text-xs font-bold text-slate-600 dark:text-slate-300">
                      {s ? percentBn(s.present_count + s.late_count, s.total_count) : "—"}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-400">
                      কোনো শ্রেণি পাওয়া যায়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!holiday.holiday && absentByClass.size > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">অনুপস্থিত শিক্ষার্থী</h3>
              {classes
                .filter((c) => absentByClass.has(c))
                .map((c) => (
                  <div
                    key={c}
                    className="rounded-2xl border border-red-100 bg-white p-3 shadow-sm dark:border-red-900/30 dark:bg-slate-900"
                  >
                    <div className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
                      {c} শ্রেণি · {toBangla(absentByClass.get(c)!.length)} জন
                    </div>
                    <div className="space-y-1.5">
                      {absentByClass.get(c)!.map(({ student, note }) => {
                        const text = absentMessage(student.name, c, date);
                        const sms = smsLink(student.guardian_phone, text);
                        const wa = whatsappLink(student.guardian_phone, text);
                        return (
                          <div
                            key={student.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60"
                          >
                            <div>
                              <div className="text-sm font-semibold text-slate-900 dark:text-white">{student.name}</div>
                              <div className="text-xs text-slate-500">
                                {student.guardian_name || "অভিভাবক"} ·{" "}
                                {student.guardian_phone ? toBangla(student.guardian_phone) : "ফোন নম্বর নেই"}
                                {note ? ` · কারণ: ${note}` : ""}
                              </div>
                            </div>
                            {sms && wa && (
                              <div className="flex gap-1.5">
                                <a href={sms} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white">
                                  SMS
                                </a>
                                <a
                                  href={wa}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                                >
                                  WhatsApp
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {tab === "month" && (
        <>
          <div className="no-print flex flex-wrap gap-2">
            {classes.map((c) => (
              <button
                key={c}
                onClick={() => setReportClass(c)}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                  c === reportClass
                    ? "bg-teal-600 text-white shadow"
                    : "bg-slate-100 text-slate-700 hover:bg-teal-50 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          {reportClass ? (
            <AttendanceMonthReport
              key={reportClass}
              className={reportClass}
              students={reportStudents}
              weeklyHolidays={weekly}
              holidays={holidays}
              todayKey={today}
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              কোনো শ্রেণি পাওয়া যায়নি।
            </div>
          )}
        </>
      )}

      {tab === "holidays" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-1 text-sm font-bold text-slate-800 dark:text-slate-100">সাপ্তাহিক ছুটি</div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              বর্তমানে: {weekly.length ? weekly.map((d) => WEEKDAYS_BN[d] + "বার").join(", ") : "নেই"} · হাজিরার সময়সীমা:
              সকাল {toBangla(deadline)}। এগুলো বদলাতে Supabase SQL Editor-এ{" "}
              <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">app_settings</code> টেবিলের
              <code className="mx-1 rounded bg-slate-100 px-1 dark:bg-slate-800">attendance_weekly_holidays</code>
              (০=রবি … ৫=শুক্র, ৬=শনি) ও
              <code className="mx-1 rounded bg-slate-100 px-1 dark:bg-slate-800">attendance_deadline</code> মান বদলান।
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">বিশেষ ছুটি যোগ করুন (ঈদ, বন্ধ ইত্যাদি)</div>
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={hDate}
                onChange={(e) => setHDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <input
                value={hReason}
                onChange={(e) => setHReason(e.target.value)}
                placeholder="কারণ (যেমন: ঈদুল ফিতর)"
                maxLength={80}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                onClick={addHoliday}
                disabled={busy}
                className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                যোগ করুন
              </button>
            </div>
            {msg && <p className="mt-2 text-xs text-red-600">{msg}</p>}
          </div>

          <div className="space-y-2">
            {holidayList.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                কোনো বিশেষ ছুটি যোগ করা নেই।
              </div>
            ) : (
              holidayList.map(([d, reason]) => (
                <div
                  key={d}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{formatDateLongBn(d)}</div>
                    <div className="text-xs text-slate-500">{reason || "ছুটি"}</div>
                  </div>
                  <button
                    onClick={() => removeHoliday(d)}
                    disabled={busy}
                    className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300"
                  >
                    বাতিল
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
