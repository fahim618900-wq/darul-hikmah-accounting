import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { shiftDate, todayInDhaka, type AttendanceStatus } from "@/lib/attendance";
import StudentProfileView, { type ProfileStudent } from "./student-profile-view";

export const dynamic = "force-dynamic";

export default async function TeacherStudentProfilePage({ params }: { params: { id: string } }) {
  const { supabase, classes } = await requireTeacher();
  const id = Number(params.id);
  if (!Number.isInteger(id) || classes.length === 0) notFound();

  // RLS-ও আটকায়, তবু এখানেও শুধু নিজের শ্রেণির শিক্ষার্থী আনা হচ্ছে
  const { data: student } = await supabase
    .from("students")
    .select(
      "id, student_id, name, class_name, section, roll, gender, guardian_name, guardian_phone, address, admission_date, blood_group, emergency_contact, status, photo_url"
    )
    .eq("id", id)
    .in("class_name", classes)
    .or("is_deleted.eq.false,is_deleted.is.null")
    .maybeSingle();

  if (!student) notFound();

  const today = todayInDhaka();
  const from = shiftDate(today, -29);
  const { data: att } = await supabase
    .from("student_attendance")
    .select("attendance_date, status, note")
    .eq("student_id", id)
    .gte("attendance_date", from)
    .lte("attendance_date", today)
    .order("attendance_date", { ascending: true });

  return (
    <StudentProfileView
      student={student as ProfileStudent}
      classes={classes}
      today={today}
      attendance={(att || []).map((a) => ({
        date: a.attendance_date as string,
        status: a.status as AttendanceStatus,
        note: (a.note as string | null) || "",
      }))}
    />
  );
}
