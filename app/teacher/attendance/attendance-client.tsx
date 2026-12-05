"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toBangla } from "@/lib/bangla";
import AttendanceMonthReport from "@/app/components/attendance-month-report";
import {
  type AttendanceStatus,
  STATUS_LABEL,
  STATUS_LIST,
  STATUS_STYLE,
  absentMessage,
  addDays,
  formatDateLongBn,
  isHolidayDate,
  smsLink,
  whatsappLink,
} from "@/lib/attendance";

type Student = {
  id: number;
  name: string;
  roll: string | null;
  class_name: string;
  guardian_name: string | null;
  guardian_phone: string | null;
};

type Session = {
  taken_at: string;
  taken_by: string | null;
  present_count: number;
  absent_count: number;
  late_count: number;
  leave_count: number;
  total_count: number;
} | null;

export default function TeacherAttendanceClient({
  classes,
  selectedClass,
  date,
  today,
  students,
  existing,
  session,
  weekly,
  holidays,
  editDays,
  deadline,
  initialView,
}: {
  classes: string[];
  selectedClass: string;
  date: string;
  today: string;
  students: Student[];
  existing: Record<number, { status: AttendanceStatus; note: string | null }>;
  session: Session;
  weekly: number[];
  holidays: Record<string, string | null>;
  editDays: number;
  deadline: string;
  initialView: "day" | "month";
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [view, setView] = useState<"day" | "month">(initialView);

  // আগে হাজিরা তোলা থাকলে সেটাই দেখাবে, নইলে সবাই "উপস্থিত" ধরে শুরু (শিক্ষক শুধু অনুপস্থিতদের বদলাবেন)
  const [status, setStatus] = useState<Record<number, AttendanceStatus>>(() => {
    const init: Record<number, AttendanceStatus> = {};
    students.forEach((s) => {
      init[s.id] = existing[s.id]?.status ?? "present";
    });
    return init;
  });
  const [notes, setNotes] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    students.forEach((s) => {
      if (existing[s.id]?.note) init[s.id] = existing[s.id].note as string;
    });
    return init;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAbsent, setSavedAbsent] = useState<Student[] | null>(null);
  const [search, setSearch] = useState("");

  const holiday = isHolidayDate(date, weekly, holidays);
  const oldestAllowed = addDays(today, -editDays);
  const tooOld = date < oldestAllowed;
  const canEdit = !holiday.holiday && !tooOld && date <= today;
  const alreadyTaken = !!session;

  const counts = useMemo(() => {
    const c: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, leave: 0 };
    students.forEach((s) => {
      c[status[s.id]] += 1;
    });
    return c;
  }, [students, status]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.name.toLowerCase().includes(q) || (s.roll || "").toLowerCase().includes(q));
  }, [students, search]);

  function go(next: { class?: string; date?: string; view?: "day" | "month" }) {
    const params = new URLSearchParams();
    params.set("class", next.class ?? selectedClass);
    params.set("date", next.date ?? date);
    if ((next.view ?? view) === "month") params.set("view", "month");
    router.push(`/teacher/attendance?${params.toString()}`);
  }

  function setAll(st: AttendanceStatus) {
    const next: Record<number, AttendanceStatus> = {};
    students.forEach((s) => {
      next[s.id] = st;
    });
    setStatus(next);
  }

  async function submit() {
    if (!canEdit || saving || students.length === 0) return;
    if (counts.absent > 0 && !window.confirm(`${toBangla(counts.absent)} জন অনুপস্থিত। হাজিরা জমা দিতে চান?`)) return;

    setSaving(true);
    setError("");
    const entries = students.map((s) => ({
      student_id: s.id,
      status: status[s.id],
      note: status[s.id] === "present" ? null : (notes[s.id] || "").trim() || null,
    }));

    const { error: err } = await supabase.rpc("submit_attendance", {
      p_class: selectedClass,
      p_date: date,
      p_entries: entries,
    });
    setSaving(false);

    if (err) {
      setError(err.message || "হাজিরা জমা দেওয়া যায়নি, আবার চেষ্টা করুন।");
      return;
    }
    setSavedAbsent(students.filter((s) => status[s.id] === "absent"));
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (classes.length === 0) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-800/40 dark:bg-amber-900/20">
        <p className="font-semibold text-amber-800 dark:text-amber-300">এখনো কোনো শ্রেণি বরাদ্দ করা হয়নি</p>
        <p className="mt-1 text-sm text-amber-700/80 dark:text-amber-400/80">
          শ্রেণি বরাদ্দ পেলে এখানে হাজিরা তুলতে পারবেন।
        </p>
      </div>
    );
  }

  const reportStudents = students.map((s) => ({ id: s.id, name: s.name, roll: s.roll, class_name: s.class_name }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">হাজিরা</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          আপনার শ্রেণির শিক্ষার্থীদের দৈনিক হাজিরা তুলুন · সময়সীমা: প্রতিদিন সকাল {toBangla(deadline)}-এর মধ্যে
        </p>
      </div>

      {/* শ্রেণি ও দিন বাছাই */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap gap-2">
          {classes.map((c) => (
            <button
              key={c}
              onClick={() => go({ class: c })}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                c === selectedClass
                  ? "bg-teal-600 text-white shadow"
                  : "bg-slate-100 text-slate-700 hover:bg-teal-50 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {c} শ্রেণি
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => go({ date: addDays(date, -1) })}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            aria-label="আগের দিন"
          >
            ‹
          </button>
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && go({ date: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            onClick={() => go({ date: addDays(date, 1) })}
            disabled={date >= today}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
            aria-label="পরের দিন"
          >
            ›
          </button>
          {date !== today && (
            <button
              onClick={() => go({ date: today })}
              className="rounded-xl bg-teal-50 px-3 py-2 text-sm font-bold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
            >
              আজ
            </button>
          )}
        </div>
      </div>

      {/* দৈনিক / মাসিক ট্যাব */}
      <div className="flex gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
        {([
          ["day", "দৈনিক হাজিরা"],
          ["month", "মাসিক রিপোর্ট"],
        ] as const).map(([v, label]) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-bold transition ${
              view === v
                ? "bg-white text-teal-800 shadow-sm dark:bg-slate-700 dark:text-teal-200"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "month" ? (
        <AttendanceMonthReport
          className={selectedClass}
          students={reportStudents}
          weeklyHolidays={weekly}
          holidays={holidays}
          todayKey={today}
        />
      ) : (
        <>
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">{formatDateLongBn(date)}</div>

          {holiday.holiday && (
            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              এই দিনটি ছুটির দিন ({holiday.reason}), তাই হাজিরা লাগবে না।
            </div>
          )}
          {!holiday.holiday && tooOld && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-300">
              এই তারিখের হাজিরা শুধু দেখা যাবে। {toBangla(editDays)} দিনের বেশি আগের হাজিরা বদলাতে অ্যাডমিনের সাথে যোগাযোগ করুন।
            </div>
          )}

          {alreadyTaken && !savedAbsent && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800/40 dark:bg-emerald-900/20 dark:text-emerald-300">
              <span className="font-bold">হাজিরা তোলা হয়েছে।</span> উপস্থিত {toBangla(session!.present_count)} · অনুপস্থিত{" "}
              {toBangla(session!.absent_count)} · বিলম্বে {toBangla(session!.late_count)} · ছুটি {toBangla(session!.leave_count)}
              {canEdit && " — প্রয়োজনে নিচে সংশোধন করে আবার জমা দিতে পারেন।"}
            </div>
          )}
          {!alreadyTaken && canEdit && !savedAbsent && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-300">
              এই দিনের হাজিরা এখনো জমা দেওয়া হয়নি।
            </div>
          )}

          {savedAbsent && (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800/40 dark:bg-emerald-900/20">
              <div className="font-bold text-emerald-800 dark:text-emerald-300">
                হাজিরা জমা হয়েছে। অ্যাডমিনকে অনুপস্থিতির বার্তা পাঠানো হয়েছে।
              </div>
              {savedAbsent.length > 0 && (
                <div>
                  <div className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    অনুপস্থিত {toBangla(savedAbsent.length)} জনের অভিভাবককে জানাতে পারেন:
                  </div>
                  <div className="space-y-2">
                    {savedAbsent.map((s) => {
                      const msg = absentMessage(s.name, selectedClass, date);
                      const sms = smsLink(s.guardian_phone, msg);
                      const wa = whatsappLink(s.guardian_phone, msg);
                      return (
                        <div
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 dark:bg-slate-900"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">{s.name}</div>
                            <div className="text-xs text-slate-500">
                              {s.guardian_name || "অভিভাবক"} · {s.guardian_phone ? toBangla(s.guardian_phone) : "ফোন নম্বর নেই"}
                            </div>
                          </div>
                          {sms && wa ? (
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
                          ) : (
                            <span className="text-xs text-slate-400">বৈধ মোবাইল নম্বর নেই</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <button
                onClick={() => setSavedAbsent(null)}
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                ঠিক আছে
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300">
              {error}
            </div>
          )}

          {students.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।
            </div>
          ) : (
            !holiday.holiday && (
              <>
                {/* সারাংশ */}
                <div className="grid grid-cols-4 gap-2">
                  {STATUS_LIST.map((st) => (
                    <div key={st} className={`rounded-2xl p-3 text-center ${STATUS_STYLE[st].chip}`}>
                      <div className="text-xl font-extrabold">{toBangla(counts[st])}</div>
                      <div className="text-[11px] font-semibold">{STATUS_LABEL[st]}</div>
                    </div>
                  ))}
                </div>

                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="নাম বা রোল খুঁজুন"
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      onClick={() => setAll("present")}
                      className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                    >
                      সবাই উপস্থিত
                    </button>
                  </div>
                )}

                {/* শিক্ষার্থী তালিকা */}
                <div className="space-y-2">
                  {visible.map((s) => {
                    const st = status[s.id];
                    return (
                      <div
                        key={s.id}
                        className={`rounded-2xl border bg-white p-3 shadow-sm dark:bg-slate-900 ${
                          st === "absent"
                            ? "border-red-200 dark:border-red-900/50"
                            : "border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {s.roll && <span className="mr-1.5 text-slate-400">{toBangla(s.roll)}.</span>}
                              {s.name}
                            </div>
                          </div>
                          <div className="flex gap-1">
                            {STATUS_LIST.map((opt) => (
                              <button
                                key={opt}
                                disabled={!canEdit}
                                onClick={() => setStatus((p) => ({ ...p, [s.id]: opt }))}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition disabled:cursor-default ${
                                  st === opt
                                    ? STATUS_STYLE[opt].active
                                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                                }`}
                              >
                                {STATUS_LABEL[opt]}
                              </button>
                            ))}
                          </div>
                        </div>
                        {st !== "present" && (
                          <input
                            value={notes[s.id] || ""}
                            disabled={!canEdit}
                            onChange={(e) => setNotes((p) => ({ ...p, [s.id]: e.target.value }))}
                            placeholder="কারণ / নোট (ঐচ্ছিক)"
                            maxLength={120}
                            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {canEdit && (
                  <div className="sticky bottom-20 z-20 md:bottom-4">
                    <button
                      onClick={submit}
                      disabled={saving}
                      className="w-full rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:opacity-60"
                    >
                      {saving
                        ? "জমা হচ্ছে…"
                        : alreadyTaken
                        ? "হাজিরা সংশোধন করে জমা দিন"
                        : `হাজিরা জমা দিন (${toBangla(students.length)} জন)`}
                    </button>
                  </div>
                )}
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
