import { requireTeacher } from "@/lib/auth";
import {
  EDIT_WINDOW_DAYS,
  isValidDate,
  shiftDate,
  sortByRoll,
  todayInDhaka,
  type AttendanceStatus,
} from "@/lib/attendance";
import AttendanceClient, { type AttStudent } from "./attendance-client";

export const dynamic = "force-dynamic";

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: { class?: string; date?: string };
}) {
  const { supabase, classes } = await requireTeacher();

  if (classes.length === 0) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-800/40 dark:bg-amber-900/20">
        <p className="font-semibold text-amber-800 dark:text-amber-300">এখনো কোনো শ্রেণি বরাদ্দ করা হয়নি</p>
        <p className="mt-1 text-sm text-amber-700/80 dark:text-amber-400/80">
          মাদ্রাসা কর্তৃপক্ষ শ্রেণি বরাদ্দ করলে এখানে হাজিরা তুলতে পারবেন।
        </p>
      </div>
    );
  }

  const today = todayInDhaka();
  const minDate = shiftDate(today, -EDIT_WINDOW_DAYS);
  const cls = searchParams.class && classes.includes(searchParams.class) ? searchParams.class : classes[0];
  let date = isValidDate(searchParams.date) ? searchParams.date : today;
  if (date > today) date = today;

  const [studentsRes, rowsRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, name, roll, section")
      .eq("class_name", cls)
      .eq("status", "active")
      .or("is_deleted.eq.false,is_deleted.is.null"),
    supabase
      .from("student_attendance")
      .select("student_id, status, note")
      .eq("class_name", cls)
      .eq("attendance_date", date),
  ]);

  const students = sortByRoll((studentsRes.data || []) as AttStudent[]);
  const existing: Record<number, { status: AttendanceStatus; note: string }> = {};
  for (const r of rowsRes.data || []) {
    existing[r.student_id as number] = {
      status: r.status as AttendanceStatus,
      note: (r.note as string | null) || "",
    };
  }
  const alreadySaved = (rowsRes.data || []).length > 0;

  return (
    <AttendanceClient
      key={`${cls}|${date}|${alreadySaved ? "s" : "n"}`}
      classes={classes}
      cls={cls}
      date={date}
      today={today}
      minDate={minDate}
      students={students}
      existing={existing}
      alreadySaved={alreadySaved}
      loadError={studentsRes.error?.message || rowsRes.error?.message || ""}
    />
  );
}
