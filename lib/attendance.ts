import { toBangla } from "@/lib/bangla";

export type AttendanceStatus = "present" | "absent" | "late" | "leave";

export const STATUS_LIST: AttendanceStatus[] = ["present", "absent", "late", "leave"];

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "উপস্থিত",
  absent: "অনুপস্থিত",
  late: "বিলম্বে",
  leave: "ছুটি",
};

// মাসিক ছকে ছোট অক্ষর
export const STATUS_SHORT: Record<AttendanceStatus, string> = {
  present: "উ",
  absent: "অ",
  late: "বি",
  leave: "ছু",
};

export const STATUS_STYLE: Record<AttendanceStatus, { active: string; chip: string }> = {
  present: {
    active: "bg-emerald-600 text-white border-emerald-600 shadow-sm",
    chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  },
  absent: {
    active: "bg-red-600 text-white border-red-600 shadow-sm",
    chip: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  },
  late: {
    active: "bg-amber-500 text-white border-amber-500 shadow-sm",
    chip: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  },
  leave: {
    active: "bg-sky-600 text-white border-sky-600 shadow-sm",
    chip: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  },
};

export const MONTHS_BN = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

export const WEEKDAYS_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"];

/** ঢাকার আজকের তারিখ (YYYY-MM-DD) — সার্ভার ও ব্রাউজার দুই জায়গাতেই একই ফল */
export function dhakaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function isValidDateKey(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + "T00:00:00Z").getTime());
}

/** YYYY-MM-DD তে দিন যোগ/বিয়োগ (টাইমজোন-নিরাপদ) */
export function addDays(dateKey: string, delta: number): string {
  const d = new Date(dateKey + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(dateKey: string): number {
  return new Date(dateKey + "T00:00:00Z").getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatDateLongBn(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return `${WEEKDAYS_BN[weekdayOf(key)]}, ${toBangla(d)} ${MONTHS_BN[m - 1]} ${toBangla(y)}`;
}

export function formatDateShortBn(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return `${toBangla(d)}/${toBangla(m)}/${toBangla(y)}`;
}

/** সাপ্তাহিক ছুটির সেটিং ("5" বা "5,6") থেকে সংখ্যার তালিকা */
export function parseWeeklyHolidays(value: string | null | undefined): number[] {
  return (value ?? "5")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x !== "")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

export function isHolidayDate(
  key: string,
  weekly: number[],
  holidays: Record<string, string | null>
): { holiday: boolean; reason: string | null } {
  if (key in holidays) return { holiday: true, reason: holidays[key] || "ছুটির দিন" };
  if (weekly.includes(weekdayOf(key))) return { holiday: true, reason: WEEKDAYS_BN[weekdayOf(key)] + "বার সাপ্তাহিক ছুটি" };
  return { holiday: false, reason: null };
}

/** অভিভাবকের কাছে বার্তা পাঠানোর লিংক (SMS / WhatsApp) — আলাদা পেইড সার্ভিস লাগে না */
export function absentMessage(studentName: string, className: string, key: string): string {
  return `আসসালামু আলাইকুম। আপনার সন্তান ${studentName} (${className} শ্রেণি) আজ ${formatDateShortBn(key)} তারিখে মাদ্রাসায় অনুপস্থিত ছিল। কারণ জানালে কৃতজ্ঞ থাকব। — দারুল হিকমাহ মাদ্রাসা`;
}

export function normalizePhoneBD(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  if (/^01\d{9}$/.test(digits)) return "88" + digits;
  if (/^\+8801\d{9}$/.test(digits)) return digits.slice(1);
  if (/^8801\d{9}$/.test(digits)) return digits;
  return null;
}

export function smsLink(phone: string | null | undefined, text: string): string | null {
  const p = normalizePhoneBD(phone);
  if (!p) return null;
  return `sms:+${p}?body=${encodeURIComponent(text)}`;
}

export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const p = normalizePhoneBD(phone);
  if (!p) return null;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export function percentBn(part: number, total: number): string {
  if (!total) return "—";
  return toBangla(Math.round((part / total) * 100)) + "%";
}


// ─────────────────────────────────────────────
// শিক্ষক/অ্যাডমিনের হাজিরা পেজগুলোর জন্য সাহায্যকারী অংশ
// (উপরের অংশ আগে থেকেই ছিল; নিচেরগুলো সেগুলোর ওপর ভিত্তি করে)
// ─────────────────────────────────────────────

export const STATUS_ORDER = STATUS_LIST;

export const STATUS_META: Record<
  AttendanceStatus,
  { label: string; chip: string; active: string; dot: string }
> = {
  present: {
    label: STATUS_LABEL.present,
    chip: "text-emerald-700 dark:text-emerald-300",
    active: "bg-emerald-600 text-white border-emerald-600",
    dot: "bg-emerald-500",
  },
  absent: {
    label: STATUS_LABEL.absent,
    chip: "text-red-700 dark:text-red-300",
    active: "bg-red-600 text-white border-red-600",
    dot: "bg-red-500",
  },
  late: {
    label: STATUS_LABEL.late,
    chip: "text-amber-700 dark:text-amber-300",
    active: "bg-amber-500 text-white border-amber-500",
    dot: "bg-amber-400",
  },
  leave: {
    label: STATUS_LABEL.leave,
    chip: "text-sky-700 dark:text-sky-300",
    active: "bg-sky-600 text-white border-sky-600",
    dot: "bg-sky-500",
  },
};

/** শিক্ষক কত দিন আগের হাজিরা পরিবর্তন করতে পারবেন (ডাটাবেসের নিয়মের সাথে মিল রাখতে হবে) */
export const EDIT_WINDOW_DAYS = 7;

export const todayInDhaka = dhakaToday;
export const isValidDate = isValidDateKey;
export const shiftDate = addDays;

/** রোল সংখ্যা অনুযায়ী সাজানো (রোল না থাকলে শেষে, তারপর নাম) */
export function sortByRoll<T extends { roll: string | null; name: string }>(list: T[]): T[] {
  const num = (r: string | null) => {
    const n = parseInt((r || "").replace(/\D/g, ""), 10);
    return Number.isNaN(n) ? Number.MAX_SAFE_INTEGER : n;
  };
  return [...list].sort((a, b) => num(a.roll) - num(b.roll) || a.name.localeCompare(b.name, "bn"));
}
