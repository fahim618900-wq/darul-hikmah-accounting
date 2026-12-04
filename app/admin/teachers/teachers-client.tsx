"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CLASSES, sortClasses } from "@/lib/classes";
import { formatDateBn, toBangla } from "@/lib/bangla";

export type TeacherProfile = {
  id: string;
  full_name: string;
  email: string | null;
  role: string;
  requested_role: string | null;
  is_held: boolean | null;
  held_reason: string | null;
  created_at: string;
  approved_at: string | null;
  classes: string[];
};

type Tab = "requests" | "active" | "inactive";

export default function TeachersClient({ initialTeachers }: { initialTeachers: TeacherProfile[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [tab, setTab] = useState<Tab>("requests");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [picker, setPicker] = useState<{ teacher: TeacherProfile; mode: "approve" | "change" } | null>(null);

  // দলভাগ
  const groups = useMemo(() => {
    const requests = initialTeachers.filter((t) => t.role === "pending" && t.requested_role === "teacher" && !t.is_held);
    const active = initialTeachers.filter((t) => t.role === "teacher" && !t.is_held);
    const inactive = initialTeachers.filter(
      (t) => (t.role === "teacher" && t.is_held) || (t.role === "pending" && t.requested_role === "teacher" && t.is_held)
    );
    return { requests, active, inactive };
  }, [initialTeachers]);

  // কোন শ্রেণিতে কতজন শিক্ষক (বরাদ্দের সময় তথ্য হিসেবে দেখানো)
  const classTeacherCount = useMemo(() => {
    const m: Record<string, number> = {};
    initialTeachers.forEach((t) => {
      if (t.role === "teacher") t.classes.forEach((c) => (m[c] = (m[c] || 0) + 1));
    });
    return m;
  }, [initialTeachers]);

  const list = groups[tab];

  async function run(id: string, fn: () => PromiseLike<{ error: { message: string } | null }>, okText: string) {
    setBusy(id);
    setMessage(null);
    const { error } = await fn();
    setBusy(null);
    if (error) {
      setMessage({ type: "err", text: error.message });
      return false;
    }
    setMessage({ type: "ok", text: okText });
    router.refresh();
    return true;
  }

  async function submitPicker(classes: string[]) {
    if (!picker) return;
    const { teacher, mode } = picker;
    const ok = await run(
      teacher.id,
      () =>
        mode === "approve"
          ? supabase.rpc("admin_approve_teacher", { p_user: teacher.id, p_classes: classes })
          : supabase.rpc("admin_set_teacher_classes", { p_user: teacher.id, p_classes: classes }),
      mode === "approve" ? `${teacher.full_name} অনুমোদিত হয়েছেন` : "শ্রেণি বরাদ্দ আপডেট হয়েছে"
    );
    if (ok) setPicker(null);
  }

  function reject(t: TeacherProfile) {
    if (!confirm(`"${t.full_name}"-এর আবেদন বাতিল করবেন? তিনি আর প্রবেশ করতে পারবেন না (পরে "সক্রিয় করুন" দিয়ে ফেরানো যাবে)।`)) return;
    run(
      t.id,
      () =>
        supabase
          .from("profiles")
          .update({ is_held: true, held_at: new Date().toISOString(), held_reason: "শিক্ষক আবেদন বাতিল" })
          .eq("id", t.id),
      "আবেদন বাতিল করা হয়েছে"
    );
  }

  function reopenRequest(t: TeacherProfile) {
    run(
      t.id,
      () => supabase.from("profiles").update({ is_held: false, held_at: null, held_reason: null }).eq("id", t.id),
      "আবেদন আবার অপেক্ষমাণ তালিকায় আনা হয়েছে"
    );
  }

  function deactivate(t: TeacherProfile) {
    const reason = prompt(`"${t.full_name}"-কে নিষ্ক্রিয় করবেন? কারণ লিখুন (ঐচ্ছিক):`);
    if (reason === null) return;
    run(t.id, () => supabase.rpc("admin_set_teacher_active", { p_user: t.id, p_active: false, p_reason: reason }), "শিক্ষক নিষ্ক্রিয় করা হয়েছে");
  }

  function activate(t: TeacherProfile) {
    run(t.id, () => supabase.rpc("admin_set_teacher_active", { p_user: t.id, p_active: true, p_reason: null }), "শিক্ষক সক্রিয় করা হয়েছে");
  }

  function revoke(t: TeacherProfile) {
    if (!confirm(`"${t.full_name}"-এর অনুমোদন বাতিল করবেন? সব শ্রেণি বরাদ্দ মুছে যাবে এবং তিনি আবার অপেক্ষমাণ অবস্থায় যাবেন।`)) return;
    run(t.id, () => supabase.rpc("admin_revoke_teacher", { p_user: t.id }), "অনুমোদন বাতিল করা হয়েছে");
  }

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "requests", label: "আবেদন", count: groups.requests.length },
    { key: "active", label: "সক্রিয় শিক্ষক", count: groups.active.length },
    { key: "inactive", label: "নিষ্ক্রিয়/বাতিল", count: groups.inactive.length },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-2xl border p-3 text-left shadow-sm transition ${
              tab === t.key
                ? "border-teal-500 bg-teal-50 ring-2 ring-teal-200 dark:bg-teal-900/20 dark:ring-teal-800"
                : "border-slate-200 bg-white hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.label}</div>
            <div className={`text-xl font-bold ${t.key === "requests" && t.count > 0 ? "text-amber-600" : "text-slate-900 dark:text-white"}`}>
              {toBangla(t.count)}
            </div>
          </button>
        ))}
      </div>

      {message && (
        <div
          className={`rounded-2xl border p-3 text-sm ${
            message.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      {list.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {tab === "requests"
            ? "কোনো নতুন শিক্ষক আবেদন নেই"
            : tab === "active"
            ? "এখনো কোনো শিক্ষক অনুমোদিত হননি"
            : "কেউ নিষ্ক্রিয় বা বাতিল নেই"}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {list.map((t) => {
            const loading = busy === t.id;
            const isRequest = t.role === "pending";
            return (
              <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-lg font-bold text-white">
                    {(t.full_name || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-slate-900 dark:text-white">{t.full_name || "নাম নেই"}</div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">{t.email || "ইমেইল নেই"}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {isRequest ? "আবেদন" : "যোগদান"}: {formatDateBn(t.created_at)}
                      {t.approved_at ? ` · অনুমোদন: ${formatDateBn(t.approved_at)}` : ""}
                    </div>
                  </div>
                </div>

                {!isRequest && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.classes.length === 0 ? (
                      <span className="text-xs text-amber-600">কোনো শ্রেণি বরাদ্দ নেই</span>
                    ) : (
                      sortClasses(t.classes).map((c) => (
                        <span key={c} className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                          {c}
                        </span>
                      ))
                    )}
                  </div>
                )}

                {t.is_held && t.held_reason && (
                  <div className="mt-2 text-[11px] text-amber-700 dark:text-amber-400">কারণ: {t.held_reason}</div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {tab === "requests" && (
                    <>
                      <Btn color="teal" disabled={loading} onClick={() => setPicker({ teacher: t, mode: "approve" })}>অনুমোদন ও শ্রেণি বরাদ্দ</Btn>
                      <Btn color="red" disabled={loading} onClick={() => reject(t)}>বাতিল</Btn>
                    </>
                  )}
                  {tab === "active" && (
                    <>
                      <Btn color="teal" disabled={loading} onClick={() => setPicker({ teacher: t, mode: "change" })}>শ্রেণি পরিবর্তন</Btn>
                      <Btn color="amber" disabled={loading} onClick={() => deactivate(t)}>নিষ্ক্রিয় করুন</Btn>
                      <Btn color="red" disabled={loading} onClick={() => revoke(t)}>অনুমোদন বাতিল</Btn>
                    </>
                  )}
                  {tab === "inactive" && (
                    <>
                      {t.role === "teacher" ? (
                        <>
                          <Btn color="emerald" disabled={loading} onClick={() => activate(t)}>সক্রিয় করুন</Btn>
                          <Btn color="teal" disabled={loading} onClick={() => setPicker({ teacher: t, mode: "change" })}>শ্রেণি পরিবর্তন</Btn>
                          <Btn color="red" disabled={loading} onClick={() => revoke(t)}>অনুমোদন বাতিল</Btn>
                        </>
                      ) : (
                        <Btn color="emerald" disabled={loading} onClick={() => reopenRequest(t)}>আবেদন পুনরায় খুলুন</Btn>
                      )}
                    </>
                  )}
                  {loading && <span className="self-center text-xs text-slate-400">অপেক্ষা করুন...</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {picker && (
        <ClassPicker
          teacher={picker.teacher}
          mode={picker.mode}
          counts={classTeacherCount}
          saving={busy === picker.teacher.id}
          onClose={() => setPicker(null)}
          onSubmit={submitPicker}
        />
      )}
    </div>
  );
}

function ClassPicker({
  teacher, mode, counts, saving, onClose, onSubmit,
}: {
  teacher: TeacherProfile;
  mode: "approve" | "change";
  counts: Record<string, number>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (classes: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>(teacher.classes);

  function toggle(c: string) {
    setSelected((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:max-w-lg sm:rounded-3xl">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {mode === "approve" ? "অনুমোদন ও শ্রেণি বরাদ্দ" : "শ্রেণি পরিবর্তন"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {teacher.full_name} — যে শ্রেণিগুলোর শিক্ষার্থী তিনি দেখতে ও সম্পাদনা করতে পারবেন তা বাছাই করুন
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CLASSES.map((c) => {
              const on = selected.includes(c);
              const others = (counts[c] || 0) - (teacher.classes.includes(c) ? 1 : 0);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggle(c)}
                  className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${
                    on
                      ? "border-teal-600 bg-teal-50 dark:bg-teal-900/20"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {c}
                    {on && <span className="text-teal-600">✓</span>}
                  </div>
                  {others > 0 && (
                    <div className="text-[10px] text-slate-500">আরও {toBangla(others)} জন শিক্ষক আছেন</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
          <button onClick={onClose} disabled={saving} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            বাতিল
          </button>
          <button
            onClick={() => onSubmit(selected)}
            disabled={saving || selected.length === 0}
            className="flex-1 rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
          >
            {saving ? "সংরক্ষণ হচ্ছে..." : mode === "approve" ? `অনুমোদন দিন (${toBangla(selected.length)}টি শ্রেণি)` : "সংরক্ষণ করুন"}
          </button>
        </div>
      </div>
    </div>
  );
}

const COLORS: Record<string, string> = {
  teal: "bg-teal-600 text-white hover:bg-teal-700",
  emerald: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300",
  amber: "bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-300",
  red: "bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-300",
};

function Btn({
  color, onClick, disabled, children,
}: {
  color: keyof typeof COLORS;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${COLORS[color]}`}
    >
      {children}
    </button>
  );
}
