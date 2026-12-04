import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[]
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // ─────────────────────────────────────────
  // /register চেক — সাইনআপ বন্ধ থাকলে সাদা পেজ
  // ─────────────────────────────────────────
  if (path === "/register") {
    const { data: setting } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "signup_enabled")
      .single();

    if (setting?.value !== "true") {
      return new NextResponse(
        "<!DOCTYPE html><html><head><title>404</title></head><body style='margin:0;background:#ffffff'></body></html>",
        {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }
      );
    }
  }

  // ─────────────────────────────────────────
  // /student চেক — পোর্টাল বন্ধ থাকলে সাদা পেজ
  // ─────────────────────────────────────────
  if (path.startsWith("/student")) {
    const { data: setting } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "student_portal_enabled")
      .single();

    if (setting?.value !== "true") {
      return new NextResponse(
        "<!DOCTYPE html><html><head><title>404</title></head><body style='margin:0;background:#ffffff'></body></html>",
        {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }
      );
    }
  }

  // লগইন না থাকলে সুরক্ষিত পেজে যেতে দেব না
  if (
    !user &&
    !path.startsWith("/login") &&
    !path.startsWith("/register") &&
    !path.startsWith("/auth") &&
    !path.startsWith("/student")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // ─────────────────────────────────────────
  // Role-Based Access Control (RBAC)
  // শিক্ষক: শুধু /teacher/*   |   অন্যরা: /teacher/* নিষিদ্ধ
  // /admin/*: শুধু admin
  // (ডাটাবেজের RLS আলাদাভাবে ব্যাকএন্ডে একই নিয়ম কার্যকর করে)
  // ─────────────────────────────────────────
  if (user) {
    const needsRole =
      path === "/login" ||
      path === "/register" ||
      path.startsWith("/dashboard") ||
      path.startsWith("/admin") ||
      path.startsWith("/teacher");

    if (needsRole) {
      const { data: me } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      const role = me?.role ?? "pending";
      const home = role === "teacher" ? "/teacher" : "/dashboard";

      let target: string | null = null;

      if (path === "/login" || path === "/register") {
        target = home;
      } else if (role === "teacher") {
        if (path.startsWith("/dashboard") || path.startsWith("/admin")) {
          target = "/teacher";
        }
      } else {
        if (path.startsWith("/teacher")) target = "/dashboard";
        else if (path.startsWith("/admin") && role !== "admin") target = "/dashboard";
      }

      if (target && target !== path) {
        const url = request.nextUrl.clone();
        url.pathname = target;
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
  }

  return supabaseResponse;
}
