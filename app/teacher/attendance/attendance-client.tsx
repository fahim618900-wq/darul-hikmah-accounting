"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toBangla } from "@/lib/bangla";
import {
  STATUS_META,
  STATUS_ORDER,
  formatDateLongBn,
  shiftDate,
  type AttendanceStatus,
} from "@/lib/attendance";

export type AttStudent = { id: number; name: string; roll: string | null; section: string | null };

export default function AttendanceClient({
  classes,
  cls,
  date,
  today,
  minDate,
  students,
  existing,
  alreadySaved,
  loadError,
}: {
  classes: string[];
  cls: string;
  date: string;
  today: string;
  minDate: string;
  students: AttStudent[];
  existing: Record<number, { status: AttendanceStatus; note: string }>;
  alreadySaved: boolean;
  loadError: string;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [statuses, setStatuses] = useState<Record<number, AttendanceStatus>>(() => {
    const m: Record<number, AttendanceStatus> = {};
    for (const s of students) m[s.id] = existing[s.id]?.status || "present";
    return m;
  });
  const [notes, setNotes] = useState<Record<number, string>>(() => {
    const m: Record<number, string> = {};
    for (const s of students) m[s.id] = existing[s.id]?.note || "";
    return m;
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(!alreadySaved);

  const counts = useMemo(() => {
    const c: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, leave: 0 };
    for (const s of students) c[statuses[s.id] || "present"]++;
    return c;
  }, [students, statuses]);

  const readOnly = date < minDate;

  function go(nextClass: string, nextDate: string) {
    router.push(`/teacher/attendance?class=${encodeURIComponent(nextClass)}&date=${nextDate}`);
  }

  function setStatus(id: number, st: AttendanceStatus) {
    setStatuses((p) => ({ ...p, [id]: st }));
    setDirty(true);
    setMsg(null);
  }

  function markAllPresent() {
    const m: Record<number, AttendanceStatus> = {};
    for (const s of students) m[s.id] = "present";
    setStatuses(m);
    setDirty(true);
    setMsg(null);
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    const rows = students.map((s) => ({
      student_id: s.id,
      status: statuses[s.id] || "present",
      note: statuses[s.id] === "absent" || statuses[s.id] === "leave" ? notes[s.id] || "" : "",
    }));
    const { data, error } = await supabase.rpc("save_class_attendance", {
      p_class: cls,
      p_date: date,
      p_rows: rows,
    });
    setSaving(false);
    if (error) {
      setMsg({
        ok: false,
        text: error.message.includes("save_class_attendance")
          ? "ডাটাবেসে হাজিরার SQL এখনো চালানো হয়নি। অ্যাডমিনকে জানান।"
          : "সংরক্ষণ হয়নি: " + error.message,
      });
      return;
    }
    const absent = (data as { absent?: number } | null)?.absent ?? counts.absent;
    setMsg({
      ok: true,
      text:
        absent > 0
          ? `হাজিরা সংরক্ষণ হয়েছে। ${toBangla(absent)} জন অনুপস্থিত — অ্যাডমিনকে জানানো হয়েছে।`
          : "হাজিরা সংরক্ষণ হয়েছে। সবাই উপস্থিত।",
    });
    setDirty(false);
    router.refresh();
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300">
        হাজিরার তথ্য আনা যায়নি: {loadError}
        <div className="mt-1 text-xs opacity-80">ডাটাবেসে হাজিরার SQL চালানো হয়েছে কিনা অ্যাডমিনকে জিজ্ঞেস করুন।</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24 md:pb-0">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">শিক্ষার্থী হাজিরা</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">{formatDateLongBn(date)}</p>
      </div>

      {/* শ্রেণি ও তারিখ */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {classes.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {classes.map((c) => (
              <button
                key={c}
                onClick={() => go(c, date)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  cls === c
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {c} শ্রেণি
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            onClick={() => go(cls, shiftDate(date, -1))}
            disabled={date <= minDate}
            aria-label="আগের দিন"
            className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 text-lg font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
          >
            ‹
          </button>
          <input
            type="date"
            value={date}
            min={minDate}
            max={today}
            onChange={(e) => e.target.value && go(cls, e.target.value)}
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            onClick={() => go(cls, shiftDate(date, 1))}
            disabled={date >= today}
            aria-label="পরের দিন"
            className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 text-lg font-bold text-slate-700 transition hover:bg-slate-200 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
          >
            ›
          </button>
          {date !== today && (
            <button
              onClick={() => go(cls, today)}
              className="h-10 shrink-0 rounded-xl bg-teal-50 px-3 text-xs font-bold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
            >
              আজ
            </button>
          )}
        </div>
      </div>

      {/* অবস্থা */}
      {alreadySaved ? (
        <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
          ✓ এই দিনের হাজিরা তোলা হয়েছে। দরকার হলে বদলে আবার সংরক্ষণ করতে পারেন।
        </div>
      ) : (
        <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
          এই দিনের হাজিরা এখনো সংরক্ষণ হয়নি। অনুপস্থিতদের চিহ্নিত করে নিচে &ldquo;সংরক্ষণ করুন&rdquo; চাপুন।
        </div>
      )}
      {readOnly && (
        <div className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:bg-red-900/20 dark:text-red-300">
          শুধু গত ৭ দিনের হাজিরা পরিবর্তন করা যায়।
        </div>
      )}

      {students.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই
        </div>
      ) : (
        <>
          {/* সারসংক্ষেপ */}
          <div className="grid grid-cols-4 gap-2">
            {STATUS_ORDER.map((st) => (
              <div
                key={st}
                className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div className={`text-lg font-extrabold ${STATUS_META[st].chip}`}>{toBangla(counts[st])}</div>
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{STATUS_META[st].label}</div>
              </div>
            ))}
          </div>

          <button
            onClick={markAllPresent}
            disabled={readOnly}
            className="w-full rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800/40 dark:bg-emerald-900/20 dark:text-emerald-300"
          >
            সবাইকে উপস্থিত করুন
          </button>

          <div className="space-y-2">
            {students.map((s) => {
              const st = statuses[s.id] || "present";
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="mb-2 flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {s.roll ? toBangla(s.roll) : "—"}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{s.name}</div>
                      {s.section && <div className="text-[11px] text-slate-500 dark:text-slate-400">শাখা: {s.section}</div>}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {STATUS_ORDER.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={readOnly}
                        onClick={() => setStatus(s.id, opt)}
                        className={`rounded-lg border py-2 text-xs font-bold transition disabled:opacity-50 ${
                          st === opt
                            ? STATUS_META[opt].active
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {STATUS_META[opt].label}
                      </button>
                    ))}
                  </div>
                  {(st === "absent" || st === "leave") && (
                    <input
                      type="text"
                      value={notes[s.id] || ""}
                      disabled={readOnly}
                      onChange={(e) => {
                        setNotes((p) => ({ ...p, [s.id]: e.target.value }));
                        setDirty(true);
                      }}
                      placeholder="কারণ লিখুন (ঐচ্ছিক)"
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {msg && (
            <div
              className={`rounded-xl px-4 py-3 text-sm font-medium ${
                msg.ok
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                  : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300"
              }`}
            >
              {msg.text}
            </div>
          )}

          <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-3 md:static md:bottom-auto md:px-0">
            <button
              onClick={save}
              disabled={saving || readOnly || !dirty}
              className="mx-auto block w-full max-w-md rounded-2xl bg-teal-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/30 transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50 md:max-w-none"
            >
              {saving ? "সংরক্ষণ হচ্ছে..." : dirty ? "হাজিরা সংরক্ষণ করুন" : "সংরক্ষিত ✓"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
