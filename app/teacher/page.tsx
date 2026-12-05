import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { toBangla } from "@/lib/bangla";
import { todayInDhaka } from "@/lib/attendance";

export default async function TeacherHomePage() {
  const { supabase, fullName, classes } = await requireTeacher();

  // বরাদ্দ করা শ্রেণির বাইরের ডেটা কোনোভাবেই আনা হয় না (RLS-ও আলাদাভাবে আটকায়)
  const { data: students } = classes.length
    ? await supabase
        .from("students")
        .select("id, class_name, status")
        .in("class_name", classes)
        .or("is_deleted.eq.false,is_deleted.is.null")
    : { data: [] as { id: number; class_name: string; status: string }[] };

  const rows = students || [];
  const perClass = classes.map((c) => {
    const list = rows.filter((s) => s.class_name === c);
    return {
      name: c,
      total: list.length,
      active: list.filter((s) => s.status === "active").length,
    };
  });
  const total = rows.length;

  // আজকের হাজিরা তোলা হয়েছে কিনা (প্রতি শ্রেণির জন্য)
  const today = todayInDhaka();
  const { data: todayAtt } = classes.length
    ? await supabase
        .from("student_attendance")
        .select("class_name, status")
        .in("class_name", classes)
        .eq("attendance_date", today)
    : { data: [] as { class_name: string; status: string }[] };
  const takenToday = new Set((todayAtt || []).map((a) => a.class_name));
  const absentToday = (todayAtt || []).filter((a) => a.status === "absent").length;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-teal-600 via-teal-600 to-emerald-600 p-5 text-white shadow-lg sm:p-7">
        <p className="text-sm text-teal-100">আসসালামু আলাইকুম</p>
        <h1 className="mt-0.5 text-2xl font-extrabold sm:text-3xl">{fullName}</h1>
        <p className="mt-2 text-sm text-teal-50/90">
          {classes.length > 0
            ? `আপনার দায়িত্বে ${toBangla(classes.length)}টি শ্রেণি · মোট ${toBangla(total)} জন শিক্ষার্থী`
            : "আপনার শিক্ষক অ্যাকাউন্ট সক্রিয় আছে"}
        </p>
      </section>

      {classes.length === 0 ? (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-800/40 dark:bg-amber-900/20">
          <p className="font-semibold text-amber-800 dark:text-amber-300">এখনো কোনো শ্রেণি বরাদ্দ করা হয়নি</p>
          <p className="mt-1 text-sm text-amber-700/80 dark:text-amber-400/80">
            শ্রেণি বরাদ্দ পেতে মাদ্রাসা কর্তৃপক্ষের সাথে যোগাযোগ করুন।
          </p>
        </div>
      ) : (
        <>
          <section>
            <h2 className="mb-2.5 text-sm font-bold text-slate-700 dark:text-slate-300">আমার শ্রেণিসমূহ</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {perClass.map((c) => (
                <Link
                  key={c.name}
                  href={`/teacher/students?class=${encodeURIComponent(c.name)}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-lg font-bold text-slate-900 dark:text-white">{c.name} শ্রেণি</div>
                    <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                      {toBangla(c.total)} জন
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    সক্রিয়: {toBangla(c.active)} · নিষ্ক্রিয়: {toBangla(c.total - c.active)}
                  </div>
                  <div className="mt-3 text-xs font-semibold text-teal-700 group-hover:underline dark:text-teal-300">
                    শিক্ষার্থী তালিকা দেখুন →
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-2.5 text-sm font-bold text-slate-700 dark:text-slate-300">আজকের হাজিরা</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((c) => {
                const done = takenToday.has(c);
                return (
                  <Link
                    key={c}
                    href={`/teacher/attendance?class=${encodeURIComponent(c)}`}
                    className={`flex items-center justify-between rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                      done
                        ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800/40 dark:bg-emerald-900/20"
                        : "border-amber-200 bg-amber-50 dark:border-amber-800/40 dark:bg-amber-900/20"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{c} শ্রেণি</div>
                      <div className={`text-xs font-semibold ${done ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>
                        {done ? "✓ হাজিরা তোলা হয়েছে" : "হাজিরা এখনো তোলা হয়নি"}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{done ? "দেখুন →" : "তুলুন →"}</span>
                  </Link>
                );
              })}
            </div>
            {absentToday > 0 && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-300">আজ মোট {toBangla(absentToday)} জন অনুপস্থিত</p>
            )}
          </section>

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              href="/teacher/students?add=1"
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-xl text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">＋</span>
              <span>
                <span className="block font-semibold text-slate-900 dark:text-white">নতুন শিক্ষার্থী যোগ করুন</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">শুধু আপনার শ্রেণিতে</span>
              </span>
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
