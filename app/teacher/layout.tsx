import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import LogoutButton from "../dashboard/logout-button";
import ThemeToggle from "../dashboard/theme-toggle";
import NotificationBell from "../dashboard/notification-bell";
import { TeacherDesktopNav, TeacherBottomNav } from "./teacher-nav";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  // সার্ভার-সাইড গার্ড: teacher না হলে এখানেই redirect হবে
  const { user, fullName, isHeld, heldReason } = await requireTeacher();

  if (isHeld) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-lg p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-5">
            <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-amber-700 mb-3">আপনার অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে</h2>
          {heldReason && <p className="text-slate-500 text-sm mb-3">কারণ: {heldReason}</p>}
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
            অনুগ্রহ করে মাদ্রাসা কর্তৃপক্ষের সাথে যোগাযোগ করুন।
          </p>
          <LogoutButton variant="full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header
        className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90"
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-16">
          <Link href="/teacher" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-md shadow-teal-500/20">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" strokeLinecap="round" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" strokeLinejoin="round" />
                <path d="M8 7h8M8 11h6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">দারুল হিকমাহ</span>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">শিক্ষক প্যানেল</span>
            </span>
          </Link>

          <TeacherDesktopNav />

          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell userId={user.id} teacherMode />
            <ThemeToggle />
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-[11px] text-slate-400">আসসালামু আলাইকুম</div>
              <div className="max-w-40 truncate text-sm font-semibold text-slate-800 dark:text-slate-200">{fullName}</div>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-3 py-5 pb-28 sm:px-6 md:pb-10">{children}</main>

      <TeacherBottomNav />
    </div>
  );
}
