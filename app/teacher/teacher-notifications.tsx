"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toBangla } from "@/lib/bangla";

type Note = {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  updated_at: string;
};

const keyOf = (n: Note) => `dbn-${n.id}-${Math.floor(new Date(n.updated_at).getTime() / 1000)}`;

export default function TeacherNotifications({ userId }: { userId: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [notes, setNotes] = useState<Note[]>([]);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    // "হাজিরা তোলা হয়নি" বার্তা দরকার হলে এখান থেকেই তৈরি হয় (ব্যর্থ হলে সমস্যা নেই)
    await supabase.rpc("generate_attendance_alerts");

    const since = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
    const [{ data: n }, { data: r }] = await Promise.all([
      supabase
        .from("app_notifications")
        .select("id, kind, title, body, link, updated_at")
        .gte("updated_at", since)
        .order("updated_at", { ascending: false })
        .limit(30),
      supabase.from("notification_reads").select("notification_key").eq("user_id", userId),
    ]);
    setNotes((n as Note[]) || []);
    setRead(new Set((r || []).map((x) => x.notification_key as string)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const unread = notes.filter((n) => !read.has(keyOf(n)));

  async function markRead(list: Note[]) {
    const fresh = list.filter((n) => !read.has(keyOf(n)));
    if (fresh.length === 0) return;
    setRead((p) => {
      const s = new Set(p);
      fresh.forEach((n) => s.add(keyOf(n)));
      return s;
    });
    await supabase
      .from("notification_reads")
      .upsert(fresh.map((n) => ({ user_id: userId, notification_key: keyOf(n) })), {
        onConflict: "user_id,notification_key",
      });
  }

  async function openNote(n: Note) {
    setOpen(false);
    markRead([n]);
    if (n.link) router.push(n.link);
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="নোটিফিকেশন"
        className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">
            {toBangla(unread.length > 9 ? "9+" : unread.length)}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:absolute sm:inset-auto sm:right-0 sm:top-11 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <span className="text-sm font-bold text-slate-900 dark:text-white">নোটিফিকেশন</span>
            {unread.length > 0 && (
              <button onClick={() => markRead(notes)} className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                সব পড়া হয়েছে
              </button>
            )}
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {notes.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">কোনো নোটিফিকেশন নেই</div>
            ) : (
              notes.map((n) => {
                const isUnread = !read.has(keyOf(n));
                const missing = n.kind === "attendance_missing";
                return (
                  <button
                    key={n.id}
                    onClick={() => openNote(n)}
                    className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60 ${
                      isUnread ? "bg-amber-50/60 dark:bg-amber-900/10" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${missing ? "bg-amber-500" : "bg-red-500"}`} />
                      <div className="min-w-0">
                        <div className={`text-sm text-slate-900 dark:text-white ${isUnread ? "font-bold" : "font-medium"}`}>{n.title}</div>
                        {n.body && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{n.body}</div>}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
