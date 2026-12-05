"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// নতুন পেজ যোগ করতে শুধু এই তালিকায় যোগ করুন
export const TEACHER_LINKS: { href: string; label: string; icon: "home" | "students" | "calendar" }[] = [
  { href: "/teacher", label: "হোম", icon: "home" },
  { href: "/teacher/students", label: "শিক্ষার্থী", icon: "students" },
  { href: "/teacher/attendance", label: "হাজিরা", icon: "calendar" },
];

function Icon({ name }: { name: "home" | "students" | "calendar" }) {
  const common = {
    width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
  };
  if (name === "home")
    return (
      <svg {...common}>
        <path d="M3 9.5L12 3l9 6.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9.5z" />
        <path d="M9 22V12h6v10" />
      </svg>
    );
  if (name === "calendar")
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <path d="M9 15l2 2 4-4" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/teacher") return pathname === "/teacher";
  return pathname === href || pathname.startsWith(href + "/");
}

/** ডেস্কটপ: হেডারের ভেতরের পিল নেভিগেশন */
export function TeacherDesktopNav() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1 shadow-inner dark:border-slate-700 dark:bg-slate-800/80 md:flex">
      {TEACHER_LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
            isActive(pathname, l.href)
              ? "bg-white text-teal-800 shadow-sm dark:bg-slate-700 dark:text-teal-200"
              : "text-slate-600 hover:bg-white hover:text-teal-800 dark:text-slate-300 dark:hover:bg-slate-700"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** মোবাইল: নিচের বার */
export function TeacherBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-md items-stretch justify-around">
        {TEACHER_LINKS.map((l) => {
          const active = isActive(pathname, l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                active ? "text-teal-700 dark:text-teal-300" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icon name={l.icon} />
              {l.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
