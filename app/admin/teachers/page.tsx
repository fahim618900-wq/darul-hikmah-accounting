import { requireAdmin } from "@/lib/auth";
import TeachersClient, { type TeacherProfile } from "./teachers-client";

export default async function AdminTeachersPage() {
  const { supabase } = await requireAdmin();

  const [{ data: profiles }, { data: assignments }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role, requested_role, is_held, held_reason, created_at, approved_at")
      .or("role.eq.teacher,requested_role.eq.teacher")
      .order("created_at", { ascending: false }),
    supabase.from("teacher_classes").select("teacher_id, class_name"),
  ]);

  const byTeacher: Record<string, string[]> = {};
  (assignments || []).forEach((a) => {
    (byTeacher[a.teacher_id] ||= []).push(a.class_name);
  });

  const teachers: TeacherProfile[] = (profiles || []).map((p) => ({
    ...p,
    classes: byTeacher[p.id] || [],
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4">
        <h2 className="mb-1 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">শিক্ষক ব্যবস্থাপনা</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          আবেদন অনুমোদন, শ্রেণি বরাদ্দ, নিষ্ক্রিয়করণ ও অনুমোদন বাতিল
        </p>
      </div>
      <TeachersClient initialTeachers={teachers} />
    </div>
  );
}
