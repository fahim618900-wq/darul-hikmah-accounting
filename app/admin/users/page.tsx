import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import UserApprovalList from "./user-approval-list";

export default async function AdminUsersPage({ searchParams }: { searchParams: { highlight?: string } }) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (myProfile?.role !== "admin") redirect("/dashboard");

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, requested_role, created_at, is_held, held_at, held_reason")
    .order("created_at", { ascending: false });

  return (
    <main className="container mx-auto px-3 sm:px-4 py-5">
      <div className="max-w-6xl mx-auto mb-4">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-1">
          ব্যবহারকারী ব্যবস্থাপনা
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Role পরিবর্তন করুন, Hold করুন বা অনুমোদন দিন
        </p>
        <Link
          href="/admin/teachers"
          className="mt-2 inline-block rounded-xl bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-900/20 dark:text-teal-300"
        >
          শিক্ষক আবেদন ও শ্রেণি বরাদ্দ →
        </Link>
      </div>

      <UserApprovalList initialProfiles={profiles || []} currentUserId={user.id}
        highlight={searchParams.highlight || ""} />
    </main>
  );
}
