import { requireTeacher } from "@/lib/auth";
import {
  type AttendanceStatus,
  dhakaToday,
  isValidDateKey,
  parseWeeklyHolidays,
} from "@/lib/attendance";
import TeacherAttendanceClient from "./attendance-client";

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: { class?: string; date?: string; view?: string };
}) {
  const { supabase, classes } = await requireTeacher();
  const today = dhakaToday();

  const selectedClass =
    searchParams.class && classes.includes(searchParams.class) ? searchParams.class : classes[0] || "";
  // ভবিষ্যতের তারিখ চাইলে আজকেই দেখানো হয়
  let date = isValidDateKey(searchParams.date) ? searchParams.date : today;
  if (date > today) date = today;

  const [settingsRes, holidaysRes] = await Promise.all([
    supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["attendance_weekly_holidays", "attendance_edit_days", "attendance_deadline"]),
    supabase.from("attendance_holidays").select("holiday_date, reason"),
  ]);

  const settings: Record<string, string | null> = {};
  (settingsRes.data || []).forEach((r) => {
    settings[r.key] = r.value;
  });
  const holidays: Record<string, string | null> = {};
  (holidaysRes.data || []).forEach((h) => {
    holidays[h.holiday_date] = h.reason;
  });

  const weekly = parseWeeklyHolidays(settings["attendance_weekly_holidays"]);
  const editDays = Number(settings["attendance_edit_days"] ?? 3) || 3;
  const deadline = settings["attendance_deadline"] || "10:00";

  // শুধু বরাদ্দ করা শ্রেণি — ফ্রন্টএন্ড কোয়েরি + ডাটাবেজ RLS দুই স্তরেই সীমাবদ্ধ
  const studentsRes = selectedClass
    ? await supabase
        .from("students")
        .select("id, name, roll, class_name, guardian_name, guardian_phone")
        .eq("class_name", selectedClass)
        .eq("status", "active")
        .or("is_deleted.eq.false,is_deleted.is.null")
    : { data: [] as never[] };

  const students = (studentsRes.data || []).slice().sort((a, b) => {
    const ra = parseInt(a.roll || "", 10);
    const rb = parseInt(b.roll || "", 10);
    if (!Number.isNaN(ra) && !Number.isNaN(rb) && ra !== rb) return ra - rb;
    return a.name.localeCompare(b.name, "bn");
  });

  const [recordsRes, sessionRes] = selectedClass
    ? await Promise.all([
        supabase
          .from("attendance_records")
          .select("student_id, status, note")
          .eq("class_name", selectedClass)
          .eq("attendance_date", date),
        supabase
          .from("attendance_sessions")
          .select("taken_at, taken_by, present_count, absent_count, late_count, leave_count, total_count")
          .eq("class_name", selectedClass)
          .eq("attendance_date", date)
          .maybeSingle(),
      ])
    : [{ data: [] }, { data: null }];

  const existing: Record<number, { status: AttendanceStatus; note: string | null }> = {};
  ((recordsRes.data || []) as { student_id: number; status: AttendanceStatus; note: string | null }[]).forEach((r) => {
    existing[r.student_id] = { status: r.status, note: r.note };
  });

  return (
    <TeacherAttendanceClient
      key={`${selectedClass}|${date}`}
      classes={classes}
      selectedClass={selectedClass}
      date={date}
      today={today}
      students={students}
      existing={existing}
      session={sessionRes.data ?? null}
      weekly={weekly}
      holidays={holidays}
      editDays={editDays}
      deadline={deadline}
      initialView={searchParams.view === "month" ? "month" : "day"}
    />
  );
}
