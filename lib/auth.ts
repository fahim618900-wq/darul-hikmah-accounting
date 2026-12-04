import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sortClasses } from "@/lib/classes";

export type AppRole = "admin" | "accountant" | "viewer" | "teacher" | "pending";

/** role অনুযায়ী ল্যান্ডিং পেজ */
export function homeForRole(role?: string | null): string {
  return role === "teacher" ? "/teacher" : "/dashboard";
}

/**
 * শিক্ষক প্যানেলের সার্ভার-সাইড গার্ড।
 * - লগইন না থাকলে /login
 * - role 'teacher' না হলে /dashboard
 * - বরাদ্দ করা শ্রেণির তালিকা সহ রিটার্ন করে
 * একই রিকোয়েস্টে layout + page দুই জায়গায় ডাকলেও একবারই চলে (cache)।
 */
export const requireTeacher = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_held, held_reason")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "teacher") redirect("/dashboard");

  const isHeld = profile.is_held === true;
  let classes: string[] = [];
  if (!isHeld) {
    const { data: rows } = await supabase
      .from("teacher_classes")
      .select("class_name")
      .eq("teacher_id", user.id);
    classes = sortClasses((rows || []).map((r) => r.class_name));
  }

  return {
    supabase,
    user,
    fullName: (profile.full_name as string) || user.email || "শিক্ষক",
    isHeld,
    heldReason: (profile.held_reason as string | null) ?? null,
    classes,
  };
});

/** শুধু অ্যাডমিনের জন্য সার্ভার-সাইড গার্ড */
export const requireAdmin = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect(homeForRole(profile?.role));
  return { supabase, user, fullName: (profile.full_name as string) || user.email || "Admin" };
});
