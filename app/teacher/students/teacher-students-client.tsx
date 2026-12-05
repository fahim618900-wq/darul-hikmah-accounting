"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import TeacherStudentForm, { type TeacherStudent } from "./teacher-student-form";
import { toBangla } from "@/lib/bangla";

export default function TeacherStudentsClient({
  students,
  classes,
  initialClass,
  openAdd,
}: {
  students: TeacherStudent[];
  classes: string[];
  initialClass: string;
  openAdd: boolean;
}) {
  const [classFilter, setClassFilter] = useState(initialClass);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(openAdd && classes.length > 0);
  const [editing, setEditing] = useState<TeacherStudent | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter && s.class_name !== classFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.roll || "").toLowerCase().includes(q) ||
        (s.student_id || "").toLowerCase().includes(q) ||
        (s.guardian_name || "").toLowerCase().includes(q) ||
        (s.guardian_phone || "").includes(q)
      );
    });
  }, [students, classFilter, search]);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(s: TeacherStudent) {
    setEditing(s);
    setFormOpen(true);
  }

  if (classes.length === 0) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-800/40 dark:bg-amber-900/20">
        <p className="font-semibold text-amber-800 dark:text-amber-300">এখনো কোনো শ্রেণি বরাদ্দ করা হয়নি</p>
        <p className="mt-1 text-sm text-amber-700/80 dark:text-amber-400/80">
          মাদ্রাসা কর্তৃপক্ষ শ্রেণি বরাদ্দ করলে এখানে শিক্ষার্থীদের দেখতে পাবেন।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">আমার শ্রেণির শিক্ষার্থী</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            মোট {toBangla(filtered.length)} জন
            {classFilter ? ` · ${classFilter} শ্রেণি` : ""}
          </p>
        </div>
        <button
          onClick={openNew}
          className="rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          ＋ নতুন শিক্ষার্থী
        </button>
      </div>

      {/* শ্রেণি ট্যাব + সার্চ */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {classes.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {["", ...classes].map((c) => (
              <button
                key={c || "all"}
                onClick={() => setClassFilter(c)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  classFilter === c
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {c || "সব শ্রেণি"}
              </button>
            ))}
          </div>
        )}
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম, রোল, আইডি বা অভিভাবকের ফোন দিয়ে খুঁজুন..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {students.length === 0 ? "এই শ্রেণিতে এখনো কোনো শিক্ষার্থী নেই" : "কোনো ফলাফল পাওয়া যায়নি"}
        </div>
      ) : (
        <>
          {/* মোবাইল: কার্ড */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 text-sm font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                      {s.photo_url ? <img src={s.photo_url} alt={s.name} className="h-full w-full object-cover" /> : s.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <Link href={`/teacher/students/${s.id}`} className="block truncate font-semibold text-slate-900 hover:text-teal-700 dark:text-white">{s.name}</Link>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">শ্রেণি: {s.class_name}{s.section ? ` · ${s.section}` : ""} · রোল: {s.roll ? toBangla(s.roll) : "—"}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">আইডি: {s.student_id || "—"}</div>
                    </div>
                  </div>
                    {s.guardian_name && (
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        অভিভাবক: {s.guardian_name}
                        {s.guardian_phone ? ` (${s.guardian_phone})` : ""}
                      </div>
                    )}
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    href={`/teacher/students/${s.id}`}
                    className="rounded-xl bg-teal-50 py-2 text-center text-sm font-semibold text-teal-700 transition hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-300"
                  >
                    প্রোফাইল
                  </Link>
                  <button
                    onClick={() => openEdit(s)}
                    className="rounded-xl bg-slate-100 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    সম্পাদনা
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* ডেস্কটপ: টেবিল */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                <tr className="text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="px-4 py-3">রোল</th>
                  <th className="px-4 py-3">নাম</th>
                  <th className="px-4 py-3">শ্রেণি</th>
                  <th className="px-4 py-3">অভিভাবক</th>
                  <th className="px-4 py-3">ফোন</th>
                  <th className="px-4 py-3">স্ট্যাটাস</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.roll ? toBangla(s.roll) : "—"}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-xs font-bold text-slate-500 dark:bg-slate-800">{s.photo_url ? <img src={s.photo_url} alt={s.name} className="h-full w-full object-cover" /> : s.name.charAt(0)}</div>
                        <div className="min-w-0"><Link href={`/teacher/students/${s.id}`} className="hover:text-teal-700 hover:underline">{s.name}</Link><div className="text-[10px] font-normal text-slate-500">আইডি: {s.student_id || "—"} · রোল: {s.roll || "—"}</div></div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {s.class_name}
                      {s.section ? ` (${s.section})` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.guardian_name || "—"}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.guardian_phone || "—"}</td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="space-x-2 px-4 py-3 text-right">
                      <Link
                        href={`/teacher/students/${s.id}`}
                        className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700 transition hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-300"
                      >
                        প্রোফাইল
                      </Link>
                      <button
                        onClick={() => openEdit(s)}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                      >
                        সম্পাদনা
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {formOpen && (
        <TeacherStudentForm
          student={editing}
          classes={classes}
          defaultClass={classFilter || classes[0]}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const active = status === "active";
  return (
    <span
      className={`inline-block shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
        active
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
          : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
      }`}
    >
      {active ? "সক্রিয়" : "নিষ্ক্রিয়"}
    </span>
  );
}
