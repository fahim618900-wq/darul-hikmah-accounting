import { requireTeacher } from "@/lib/auth";
import TeacherStudentsClient from "./teacher-students-client";

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: { class?: string; add?: string };
}) {
  const { supabase, classes } = await requireTeacher();

  // শুধু বরাদ্দ করা শ্রেণি — ফ্রন্টএন্ড কোয়েরি + ডাটাবেজ RLS দুই স্তরেই সীমাবদ্ধ
  const { data: students } = classes.length
    ? await supabase
        .from("students")
        .select(
          "id, student_id, name, class_name, section, roll, gender, guardian_name, guardian_phone, address, admission_date, blood_group, emergency_contact, status, photo_url"
        )
        .in("class_name", classes)
        .or("is_deleted.eq.false,is_deleted.is.null")
        .order("class_name", { ascending: true })
        .order("roll", { ascending: true })
    : { data: [] };

  const initialClass =
    searchParams.class && classes.includes(searchParams.class) ? searchParams.class : "";

  return (
    <TeacherStudentsClient
      students={students || []}
      classes={classes}
      initialClass={initialClass}
      openAdd={searchParams.add === "1"}
    />
  );
}
