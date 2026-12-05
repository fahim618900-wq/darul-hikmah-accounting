"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type TeacherStudent = {
  id: number;
  student_id: string | null;
  name: string;
  class_name: string;
  section: string | null;
  roll: string | null;
  gender: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  address: string | null;
  admission_date: string | null;
  blood_group: string | null;
  emergency_contact: string | null;
  status: string;
  photo_url?: string | null;
};

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white";

function today() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function TeacherStudentForm({
  student,
  classes,
  defaultClass,
  onClose,
}: {
  student: TeacherStudent | null;
  classes: string[];
  defaultClass: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [numberPreview, setNumberPreview] = useState({ student_id: student?.student_id || "তৈরি হচ্ছে...", roll: student?.roll || "তৈরি হচ্ছে..." });

  const [form, setForm] = useState({
    student_id: student?.student_id || "",
    name: student?.name || "",
    class_name: student?.class_name || defaultClass,
    section: student?.section || "",
    roll: student?.roll || "",
    gender: student?.gender || "",
    guardian_name: student?.guardian_name || "",
    guardian_phone: student?.guardian_phone || "",
    address: student?.address || "",
    admission_date: student?.admission_date || today(),
    blood_group: student?.blood_group || "",
    emergency_contact: student?.emergency_contact || "",
  });

  useEffect(() => {
    if (student) return;
    let cancelled = false;
    async function loadNumbers() {
      setNumberPreview({ student_id: "তৈরি হচ্ছে...", roll: "তৈরি হচ্ছে..." });
      const { data, error } = await supabase.rpc("preview_student_numbers", {
        p_class_name: form.class_name,
        p_admission_date: form.admission_date || today(),
      });
      if (cancelled) return;
      if (error || !data?.length) {
        setNumberPreview({ student_id: "SQL চালু হলে দেখাবে", roll: "SQL চালু হলে দেখাবে" });
        return;
      }
      setNumberPreview({ student_id: data[0].student_id, roll: data[0].roll });
    }
    loadNumbers();
    return () => { cancelled = true; };
  }, [student, form.class_name, form.admission_date]);

  function update<K extends keyof typeof form>(k: K, v: string) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) return setError("শিক্ষার্থীর নাম দিন");
    if (!form.gender) return setError("লিঙ্গ নির্বাচন করুন");
    // ফ্রন্টএন্ড চেক (আসল নিরাপত্তা ডাটাবেজের RLS দিয়ে নিশ্চিত করা)
    if (!classes.includes(form.class_name)) return setError("এই শ্রেণিতে আপনার অনুমতি নেই");

    setLoading(true);

    // বেতন/ছাড়/স্ট্যাটাস ইচ্ছাকৃতভাবে পাঠানো হচ্ছে না — ডাটাবেজ ট্রিগারও এগুলো আটকায়
    const payload = {
      name: form.name.trim(),
      class_name: form.class_name,
      section: form.section.trim() || null,
      roll: student ? (form.roll.trim() || null) : null,
      gender: form.gender,
      guardian_name: form.guardian_name.trim() || null,
      guardian_phone: form.guardian_phone.trim() || null,
      address: form.address.trim() || null,
      admission_date: form.admission_date || null,
      blood_group: form.blood_group || null,
      emergency_contact: form.emergency_contact.trim() || null,
    };

    const result = student
      ? await supabase.from("students").update(payload).eq("id", student.id)
      : await supabase.from("students").insert(payload);

    if (result.error) {
      setError(
        result.error.message.includes("row-level security")
          ? "এই শ্রেণির ডেটা পরিবর্তনের অনুমতি আপনার নেই"
          : result.error.message
      );
      setLoading(false);
      return;
    }

    setLoading(false);
    onClose();
    router.refresh();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:max-h-[90vh] sm:max-w-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {student ? "শিক্ষার্থীর তথ্য সম্পাদনা" : "নতুন শিক্ষার্থী যোগ"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              বেতন ও ছাড়ের তথ্য কর্তৃপক্ষ নির্ধারণ করবেন
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300">
              {error}
            </div>
          )}

          <Field label="শিক্ষার্থীর নাম *">
            <input className={inputClass} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="যেমন: আহমাদ আব্দুল্লাহ" required />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="শ্রেণি *">
              <select className={inputClass} value={form.class_name} onChange={(e) => update("class_name", e.target.value)}>
                {classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="শাখা">
              <input className={inputClass} value={form.section} onChange={(e) => update("section", e.target.value)} placeholder="ক, খ" />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="রোল">
              <input className={`${inputClass} ${student ? "" : "bg-slate-100 dark:bg-slate-700"}`} value={student ? form.roll : numberPreview.roll} onChange={(e) => student && update("roll", e.target.value)} readOnly={!student} placeholder="স্বয়ংক্রিয়" />
            </Field>
            <Field label="আইডি নম্বর">
              <input className={`${inputClass} bg-slate-100 dark:bg-slate-700`} value={student ? form.student_id : numberPreview.student_id} readOnly placeholder="স্বয়ংক্রিয়" />
            </Field>
          </div>

          <Field label="লিঙ্গ *">
            <div className="grid grid-cols-3 gap-2">
              {[
                ["male", "ছেলে"],
                ["female", "মেয়ে"],
                ["other", "অন্যান্য"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => update("gender", v)}
                  className={`rounded-xl border-2 py-2.5 text-sm font-medium transition ${
                    form.gender === v
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-transparent bg-slate-50 text-slate-600 hover:border-slate-300 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="অভিভাবকের নাম">
              <input className={inputClass} value={form.guardian_name} onChange={(e) => update("guardian_name", e.target.value)} />
            </Field>
            <Field label="অভিভাবকের ফোন">
              <input className={inputClass} value={form.guardian_phone} onChange={(e) => update("guardian_phone", e.target.value)} inputMode="tel" />
            </Field>
          </div>

          <Field label="ঠিকানা">
            <textarea className={inputClass} rows={2} value={form.address} onChange={(e) => update("address", e.target.value)} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="ভর্তির তারিখ">
              <input type="date" className={inputClass} value={form.admission_date} onChange={(e) => update("admission_date", e.target.value)} />
            </Field>
            <Field label="রক্তের গ্রুপ">
              <select className={inputClass} value={form.blood_group} onChange={(e) => update("blood_group", e.target.value)}>
                <option value="">-- নির্বাচন --</option>
                {BLOOD.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="জরুরি যোগাযোগ">
            <input className={inputClass} value={form.emergency_contact} onChange={(e) => update("emergency_contact", e.target.value)} inputMode="tel" />
          </Field>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={loading} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
              বাতিল
            </button>
            <button type="submit" disabled={loading} className="flex-1 rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60">
              {loading ? "সংরক্ষণ হচ্ছে..." : student ? "আপডেট করুন" : "সংরক্ষণ করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">{label}</span>
      {children}
    </label>
  );
}
