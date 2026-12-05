import { requireAdmin } from "@/lib/auth";
import { sortClasses } from "@/lib/classes";
import { dhakaToday, isValidDateKey, parseWeeklyHolidays } from "@/lib/attendance";
import AdminAttendanceClient from "./attendance-admin-client";

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: { date?: string; class?: string; view?: string };
}) {
  const { supabase } = await requireAdmin();
  const today = dhakaToday();
  let date = isValidDateKey(searchParams.date) ? searchParams.date : today;
  if (date > today) date = today;

  const [studentsRes, assignRes, sessionsRes, recordsRes, holidaysRes, settingsRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, name, roll, class_name, guardian_name, guardian_phone")
      .eq("status", "active")
      .or("is_deleted.eq.false,is_deleted.is.null"),
    supabase.from("teacher_classes").select("teacher_id, class_name"),
    supabase
      .from("attendance_sessions")
      .select("class_name, taken_by, taken_at, present_count, absent_count, late_count, leave_count, total_count")
      .eq("attendance_date", date),
    supabase
      .from("attendance_records")
      .select("student_id, class_name, status, note")
      .eq("attendance_date", date)
      .eq("status", "absent"),
    supabase.from("attendance_holidays").select("holiday_date, reason").order("holiday_date", { ascending: false }),
    supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["attendance_weekly_holidays", "attendance_deadline", "attendance_edit_days"]),
  ]);

  // শিক্ষকের নাম
  const teacherIds = Array.from(new Set((assignRes.data || []).map((a) => a.teacher_id)));
  const { data: teacherProfiles } = teacherIds.length
    ? await supabase.from("profiles").select("id, full_name, email, is_held").in("id", teacherIds)
    : { data: [] as { id: string; full_name: string | null; email: string | null; is_held: boolean | null }[] };
  const nameOf = new Map((teacherProfiles || []).map((p) => [p.id, p.full_name || p.email || "শিক্ষক"]));
  const heldIds = new Set((teacherProfiles || []).filter((p) => p.is_held).map((p) => p.id));

  const teachersByClass: Record<string, string[]> = {};
  (assignRes.data || []).forEach((a) => {
    if (heldIds.has(a.teacher_id)) return;
    (teachersByClass[a.class_name] ||= []).push(nameOf.get(a.teacher_id) || "শিক্ষক");
  });

  const settings: Record<string, string | null> = {};
  (settingsRes.data || []).forEach((r) => {
    settings[r.key] = r.value;
  });
  const holidays: Record<string, string | null> = {};
  (holidaysRes.data || []).forEach((h) => {
    holidays[h.holiday_date] = h.reason;
  });

  const studentClasses = Array.from(new Set((studentsRes.data || []).map((s) => s.class_name)));
  const allClasses = sortClasses(Array.from(new Set([...studentClasses, ...Object.keys(teachersByClass)])));

  const takerNames: Record<string, string> = {};
  (sessionsRes.data || []).forEach((s) => {
    if (s.taken_by && nameOf.has(s.taken_by)) takerNames[s.class_name] = nameOf.get(s.taken_by)!;
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4">
        <h2 className="mb-1 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">হাজিরা</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          শ্রেণিভিত্তিক দৈনিক অবস্থা, অনুপস্থিত শিক্ষার্থী, মাসিক রিপোর্ট ও ছুটির দিন
        </p>
      </div>
      <AdminAttendanceClient
        date={date}
        today={today}
        classes={allClasses}
        students={studentsRes.data || []}
        teachersByClass={teachersByClass}
        sessions={sessionsRes.data || []}
        takerNames={takerNames}
        absentRecords={(recordsRes.data || []) as { student_id: number; class_name: string; status: string; note: string | null }[]}
        holidays={holidays}
        weekly={parseWeeklyHolidays(settings["attendance_weekly_holidays"])}
        deadline={settings["attendance_deadline"] || "10:00"}
        initialClass={searchParams.class && allClasses.includes(searchParams.class) ? searchParams.class : allClasses[0] || ""}
        initialView={searchParams.view === "month" ? "month" : "day"}
      />
    </div>
  );
}
