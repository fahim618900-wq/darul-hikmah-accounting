"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import TeacherStudentForm, { type TeacherStudent } from "../teacher-student-form";
import { toBangla, formatDateBn } from "@/lib/bangla";
import {
  STATUS_META,
  STATUS_ORDER,
  formatDateShortBn,
  shiftDate,
  type AttendanceStatus,
} from "@/lib/attendance";

export type ProfileStudent = TeacherStudent & { photo_url: string | null };
type Att = { date: string; status: AttendanceStatus; note: string };

const GENDER: Record<string, string> = { male: "ছেলে", female: "মেয়ে", other: "অন্যান্য", ছেলে: "ছেলে", মেয়ে: "মেয়ে" };

export default function StudentProfileView({
  student,
  classes,
  today,
  attendance,
}: {
  student: ProfileStudent;
  classes: string[];
  today: string;
  attendance: Att[];
}) {
  const [editing, setEditing] = useState(false);

  const stats = useMemo(() => {
    const c: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, leave: 0 };
    for (const a of attendance) c[a.status]++;
    const total = attendance.length;
    const attended = c.present + c.late;
    return { c, total, percent: total ? Math.round((attended / total) * 100) : null };
  }, [attendance]);

  // শেষ ৩০ দিনের স্ট্রিপ
  const strip = useMemo(() => {
    const map = new Map(attendance.map((a) => [a.date, a]));
    return Array.from({ length: 30 }, (_, i) => {
      const d = shiftDate(today, i - 29);
      return { date: d, rec: map.get(d) || null };
    });
  }, [attendance, today]);

  const recentAbsences = useMemo(
    () => attendance.filter((a) => a.status === "absent").slice(-6).reverse(),
    [attendance]
  );

  const active = student.status === "active";
  const phone = student.guardian_phone?.trim();
  const emergency = student.emergency_contact?.trim();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/teacher/students?class=${encodeURIComponent(student.class_name)}`}
          className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          ← শিক্ষার্থী তালিকা
        </Link>
        <button
          onClick={() => setEditing(true)}
          className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          ✎ তথ্য সম্পাদনা
        </button>
      </div>

      {/* হিরো কার্ড */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="h-20 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 sm:h-24" />
        <div className="px-5 pb-5">
          <div className="-mt-10 flex items-end gap-4 sm:-mt-12">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-slate-100 shadow-md dark:border-slate-900 dark:bg-slate-800 sm:h-24 sm:w-24">
              {student.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={student.photo_url} alt={student.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-100 to-emerald-100 text-3xl font-extrabold text-teal-700 dark:from-teal-900/40 dark:to-emerald-900/40 dark:text-teal-300">
                  {student.name.trim().charAt(0)}
                </div>
              )}
            </div>
            <div className="min-w-0 pb-1">
              <h1 className="truncate text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">{student.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge tone="teal">{student.class_name} শ্রেণি</Badge>
                {student.section && <Badge tone="slate">শাখা {student.section}</Badge>}
                <Badge tone="slate">রোল {student.roll ? toBangla(student.roll) : "—"}</Badge>
                <Badge tone={active ? "green" : "gray"}>{active ? "সক্রিয়" : "নিষ্ক্রিয়"}</Badge>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* ব্যক্তিগত তথ্য */}
        <Card title="ব্যক্তিগত তথ্য">
          <Row label="শিক্ষার্থী আইডি" value={student.student_id} />
          <Row label="লিঙ্গ" value={student.gender ? GENDER[student.gender] || student.gender : null} />
          <Row label="রক্তের গ্রুপ" value={student.blood_group} />
          <Row label="ভর্তির তারিখ" value={student.admission_date ? formatDateBn(student.admission_date) : null} />
          <Row label="ঠিকানা" value={student.address} />
        </Card>

        {/* অভিভাবক */}
        <Card title="অভিভাবক ও যোগাযোগ">
          <Row label="অভিভাবকের নাম" value={student.guardian_name} />
          <Row label="অভিভাবকের ফোন" value={phone ? toBangla(phone) : null} />
          <Row label="জরুরি যোগাযোগ" value={emergency ? toBangla(emergency) : null} />
          {(phone || emergency) && (
            <div className="flex flex-wrap gap-2 pt-3">
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  📞 অভিভাবককে কল
                </a>
              )}
              {emergency && (
                <a
                  href={`tel:${emergency}`}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                >
                  জরুরি নম্বরে কল
                </a>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* হাজিরা */}
      <Card title="হাজিরা (শেষ ৩০ দিন)">
        {stats.total === 0 ? (
          <p className="py-2 text-sm text-slate-500 dark:text-slate-400">এখনো কোনো হাজিরা তোলা হয়নি।</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-xl bg-teal-50 px-3 py-2.5 text-center dark:bg-teal-900/20">
                <div className="text-xl font-extrabold text-teal-700 dark:text-teal-300">
                  {stats.percent !== null ? `${toBangla(stats.percent)}%` : "—"}
                </div>
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">উপস্থিতির হার</div>
              </div>
              {STATUS_ORDER.map((st) => (
                <div key={st} className="rounded-xl bg-slate-50 px-3 py-2.5 text-center dark:bg-slate-800">
                  <div className={`text-xl font-extrabold ${STATUS_META[st].chip}`}>{toBangla(stats.c[st])}</div>
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{STATUS_META[st].label}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-1">
              {strip.map(({ date, rec }) => (
                <span
                  key={date}
                  title={`${formatDateShortBn(date)} — ${rec ? STATUS_META[rec.status].label : "হাজিরা নেই"}`}
                  className={`h-5 w-5 rounded-md sm:h-6 sm:w-6 ${
                    rec ? STATUS_META[rec.status].dot : "bg-slate-200 dark:bg-slate-700"
                  }`}
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-500 dark:text-slate-400">
              {STATUS_ORDER.map((st) => (
                <span key={st} className="flex items-center gap-1">
                  <span className={`h-2.5 w-2.5 rounded-sm ${STATUS_META[st].dot}`} />
                  {STATUS_META[st].label}
                </span>
              ))}
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
                হাজিরা নেই
              </span>
            </div>

            {recentAbsences.length > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">সাম্প্রতিক অনুপস্থিতি</div>
                <ul className="space-y-1">
                  {recentAbsences.map((a) => (
                    <li key={a.date} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="rounded-md bg-red-50 px-2 py-0.5 font-semibold text-red-700 dark:bg-red-900/20 dark:text-red-300">
                        {formatDateShortBn(a.date)}
                      </span>
                      <span>{a.note || "কারণ লেখা নেই"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        <div className="pt-4">
          <Link
            href={`/teacher/attendance?class=${encodeURIComponent(student.class_name)}`}
            className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
          >
            এই শ্রেণির হাজিরা তুলুন →
          </Link>
        </div>
      </Card>

      {editing && (
        <TeacherStudentForm
          student={student}
          classes={classes}
          defaultClass={student.class_name}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-3 text-sm font-bold text-slate-700 dark:text-slate-200">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 last:border-0 dark:border-slate-800">
      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-right text-sm font-medium text-slate-900 dark:text-white">{value || "—"}</span>
    </div>
  );
}

function Badge({ tone, children }: { tone: "teal" | "slate" | "green" | "gray"; children: React.ReactNode }) {
  const tones = {
    teal: "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300",
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    gray: "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  };
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tones[tone]}`}>{children}</span>;
}
