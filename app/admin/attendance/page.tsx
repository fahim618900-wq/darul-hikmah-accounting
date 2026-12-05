import { requireAdmin } from "@/lib/auth";
import { toBangla } from "@/lib/bangla";
import { STATUS_META, formatDateLongBn, isValidDate, sortByRoll, todayInDhaka } from "@/lib/attendance";
import { sortClasses } from "@/lib/classes";
import DateFilter from "./date-filter";

export const dynamic = "force-dynamic";

type Student = { id: number; name: string; roll: string | null; class_name: string };
type Row = { student_id: number; class_name: string; status: string; note: string | null; marked_by: string | null; updated_at: string };

export default async function AdminAttendancePage({ searchParams }: { searchParams: { date?: string } }) {
  const { supabase } = await requireAdmin();

  const today = todayInDhaka();
  let date = isValidDate(searchParams.date) ? searchParams.date : today;
  if (date > today) date = today;

  const [stuRes, attRes, tcRes, profRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, name, roll, class_name")
      .eq("status", "active")
      .or("is_deleted.eq.false,is_deleted.is.null"),
    supabase
      .from("student_attendance")
      .select("student_id, class_name, status, note, marked_by, updated_at")
      .eq("attendance_date", date),
    supabase.from("teacher_classes").select("teacher_id, class_name"),
    supabase.from("profiles").select("id, full_name").in("role", ["teacher", "admin"]),
  ]);

  const loadError = stuRes.error?.message || attRes.error?.message || "";
  const students = (stuRes.data || []) as Student[];
  const rows = (attRes.data || []) as Row[];
  const names = new Map((profRes.data || []).map((p) => [p.id as string, (p.full_name as string) || ""]));

  const classNames = sortClasses(Array.from(new Set(students.map((s) => s.class_name))));

  const cards = classNames.map((cn) => {
    const list = sortByRoll(students.filter((s) => s.class_name === cn));
    const recs = rows.filter((r) => r.class_name === cn);
    const byId = new Map(recs.map((r) => [r.student_id, r]));
    const teachers = (tcRes.data || [])
      .filter((t) => t.class_name === cn)
      .map((t) => names.get(t.teacher_id as string) || "")
      .filter(Boolean);
    const count = (st: string) => recs.filter((r) => r.status === st).length;
    const absent = list.filter((s) => byId.get(s.id)?.status === "absent").map((s) => ({ name: s.name, note: byId.get(s.id)?.note || "" }));
    const markers = Array.from(new Set(recs.map((r) => names.get(r.marked_by || "") || "")).values()).filter(Boolean);
    return {
      name: cn,
      total: list.length,
      taken: recs.length > 0,
      teachers,
      markers,
      present: count("present"),
      absentCount: count("absent"),
      late: count("late"),
      leave: count("leave"),
      absent,
    };
  });

  const takenCount = cards.filter((c) => c.taken).length;
  const missing = cards.filter((c) => !c.taken && c.teachers.length > 0);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">শিক্ষার্থী হাজিরা</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">{formatDateLongBn(date)}</p>
      </div>

      <DateFilter date={date} today={today} />

      {loadError && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
          হাজিরার তথ্য আনা যায়নি: {loadError}. ডাটাবেসে হাজিরার SQL চালানো হয়েছে কিনা দেখুন।
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Stat label="মোট শ্রেণি" value={toBangla(cards.length)} />
        <Stat label="হাজিরা তোলা হয়েছে" value={toBangla(takenCount)} tone="green" />
        <Stat label="তোলা হয়নি (শিক্ষকসহ)" value={toBangla(missing.length)} tone={missing.length ? "red" : "slate"} />
      </div>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          কোনো সক্রিয় শিক্ষার্থী নেই
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {cards.map((c) => (
            <section
              key={c.name}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">{c.name} শ্রেণি</h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    শিক্ষক: {c.teachers.length ? c.teachers.join(", ") : "বরাদ্দ নেই"} · শিক্ষার্থী {toBangla(c.total)} জন
                  </p>
                </div>
                {c.taken ? (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    ✓ তোলা হয়েছে
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    তোলা হয়নি
                  </span>
                )}
              </div>

              {c.taken && (
                <>
                  <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                    <Mini label={STATUS_META.present.label} value={c.present} cls={STATUS_META.present.chip} />
                    <Mini label={STATUS_META.absent.label} value={c.absentCount} cls={STATUS_META.absent.chip} />
                    <Mini label={STATUS_META.late.label} value={c.late} cls={STATUS_META.late.chip} />
                    <Mini label={STATUS_META.leave.label} value={c.leave} cls={STATUS_META.leave.chip} />
                  </div>
                  {c.absent.length > 0 && (
                    <div className="mt-3 rounded-xl bg-red-50 p-3 dark:bg-red-900/15">
                      <div className="mb-1 text-[11px] font-bold text-red-700 dark:text-red-300">অনুপস্থিত</div>
                      <ul className="space-y-0.5 text-xs text-slate-700 dark:text-slate-200">
                        {c.absent.map((a) => (
                          <li key={a.name}>
                            {a.name}
                            {a.note ? <span className="text-slate-500 dark:text-slate-400"> — {a.note}</span> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {c.markers.length > 0 && (
                    <p className="mt-2 text-[11px] text-slate-400">হাজিরা তুলেছেন: {c.markers.join(", ")}</p>
                  )}
                </>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone = "slate" }: { label: string; value: string; tone?: "slate" | "green" | "red" }) {
  const t = {
    slate: "text-slate-900 dark:text-white",
    green: "text-emerald-600 dark:text-emerald-300",
    red: "text-red-600 dark:text-red-300",
  }[tone];
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-center dark:border-slate-800 dark:bg-slate-900">
      <div className={`text-xl font-extrabold ${t}`}>{value}</div>
      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  );
}

function Mini({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className="rounded-lg bg-slate-50 py-1.5 dark:bg-slate-800">
      <div className={`text-base font-extrabold ${cls}`}>{toBangla(value)}</div>
      <div className="text-[10px] text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  );
}
