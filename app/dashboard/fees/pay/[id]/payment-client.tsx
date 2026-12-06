"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isBeforeAdmission, admissionPeriod, netMonthlyFee } from "@/lib/financial";

type Student = {
  id: number;
  name: string;
  student_id: string | null;
  class_name: string;
  section: string | null;
  roll: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  monthly_fee: number;
  discount: number;
  admission_date?: string | null;
};

type ExistingPayment = {
  amount: number;
  month: number;
  year: number;
  payment_date: string;
  receipt_no: string | null;
};

const MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

function toBangla(input: string | number): string {
  const map: Record<string, string> = {
    "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
    "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯",
  };
  return String(input).replace(/[0-9]/g, (d) => map[d]);
}

function friendlyError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("duplicate") || m.includes("unique"))
    return "এই তথ্য আগেই সংরক্ষণ করা হয়েছে। আবার চেষ্টা করুন।";
  if (m.includes("closed") || m.includes("বন্ধ"))
    return "এই মাস বন্ধ করা হয়েছে। পরিবর্তন করা যাবে না।";
  if (m.includes("network") || m.includes("fetch"))
    return "ইন্টারনেট সংযোগে সমস্যা। আবার চেষ্টা করুন।";
  if (m.includes("permission") || m.includes("denied"))
    return "আপনার অনুমতি নেই। Admin-এর সাথে যোগাযোগ করুন।";
  return "সমস্যা হয়েছে। আবার চেষ্টা করুন বা Admin-এর সাথে যোগাযোগ করুন।";
}

export default function PaymentClient({
  student,
  currentMonth,
  currentYear,
  paidThisMonth,
  existingPayments,
}: {
  student: Student;
  currentMonth: number;
  currentYear: number;
  paidThisMonth: number;
  existingPayments: ExistingPayment[];
}) {
  const router = useRouter();
  const supabase = createClient();

  // মাসিক ফি ভর্তির মাস থেকে শুরু (ভর্তির আগের মাসে প্রাপ্য ০)
  const payable = netMonthlyFee(student);
  const currentMonthPayments = existingPayments.filter(
    (p) => p.month === currentMonth && p.year === currentYear
  );
  const remaining = isBeforeAdmission(student, currentMonth, currentYear)
    ? 0
    : Math.max(0, payable - paidThisMonth);
  const admission = admissionPeriod(student.admission_date);

  type DueMonth = { month: number; year: number; paid: number; due: number };
  const periodStart = admission ? admission.year * 12 + admission.month - 1 : currentYear * 12;
  const periodEnd = currentYear * 12 + currentMonth - 1;
  const dueMonths: DueMonth[] = [];
  for (let index = periodStart; index <= periodEnd; index++) {
    const year = Math.floor(index / 12);
    const month = (index % 12) + 1;
    const paid = existingPayments.filter((p) => p.month === month && p.year === year)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const due = Math.max(0, payable - paid);
    if (due > 0) dueMonths.push({ month, year, paid, due });
  }

  const [selectedAmounts, setSelectedAmounts] = useState<Record<string, string>>({});
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [successData, setSuccessData] = useState<{
    receiptNo: string; amount: number; paymentId: number;
    months: { month: number; year: number; amount: number }[];
  } | null>(null);

  const selectedRows = dueMonths
    .filter((item) => Object.prototype.hasOwnProperty.call(selectedAmounts, `${item.year}-${item.month}`))
    .map((item) => ({ ...item, amount: Number(selectedAmounts[`${item.year}-${item.month}`]) }));
  const selectedTotal = selectedRows.reduce((sum, item) => sum + (Number.isFinite(item.amount) ? item.amount : 0), 0);

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    if (!selectedRows.length) {
      setError("কমপক্ষে একটি বকেয়া মাস নির্বাচন করুন।");
      setLoading(false);
      return;
    }
    const invalid = selectedRows.find((item) => !Number.isFinite(item.amount) || item.amount <= 0);
    if (invalid) {
      setError(`${MONTHS[invalid.month - 1]} ${invalid.year} মাসের সঠিক জমার পরিমাণ দিন।`);
      setLoading(false);
      return;
    }
    const overpaid = selectedRows.filter((item) => item.paid + item.amount > payable);
    if (overpaid.length && !confirm(
      "সতর্কতা! নির্বাচিত কিছু মাসে প্রাপ্যের বেশি জমা হবে:\n\n" +
      overpaid.map((item) => `${MONTHS[item.month - 1]} ${item.year}: প্রাপ্য ৳${payable}, আগে জমা ৳${item.paid}, এখন ৳${item.amount}`).join("\n") +
      "\n\nতবুও কি চালিয়ে যাবেন?"
    )) {
      setLoading(false);
      return;
    }
    const duplicate = selectedRows.find((item) =>
      existingPayments.some((p) => p.month === item.month && p.year === item.year && Number(p.amount) === item.amount)
    );
    if (duplicate && !confirm(`সতর্কতা! ${MONTHS[duplicate.month - 1]} ${duplicate.year} মাসে একই পরিমাণ আগে জমা হয়েছে। তবুও কি চালিয়ে যাবেন?`)) {
      setLoading(false);
      return;
    }

    const receiptNo = `R-${currentYear}${String(currentMonth).padStart(2, "0")}-${Date.now().toString().slice(-7)}`;
    const rows = selectedRows.map((item) => ({
      student_id: student.id, month: item.month, year: item.year, amount: item.amount,
      payment_method: paymentMethod, receipt_no: receiptNo, note: note || null,
    }));
    const { data, error: err } = await supabase.from("fee_payments").insert(rows).select("id, month, year, amount");
    if (err || !data?.length) {
      setError(friendlyError(err?.message || "পেমেন্ট সংরক্ষণ করা যায়নি"));
      setLoading(false);
      return;
    }
    setSuccessData({
      receiptNo, amount: selectedTotal, paymentId: data[0].id,
      months: data.map((item) => ({ month: Number(item.month), year: Number(item.year), amount: Number(item.amount) })),
    });
    setShowSuccess(true);
    setLoading(false);
    router.refresh();
  }
  /* ==================== সফল পেজ ==================== */
  if (showSuccess && successData) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-lg text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-5">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>

          <h2 className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mb-2">
            সফল হয়েছে!
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
            বেতন সফলভাবে জমা হয়েছে
          </p>

          <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 mb-6 text-left">
            <div className="flex justify-between py-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 text-sm">শিক্ষার্থী</span>
              <span className="font-semibold text-slate-900 dark:text-white text-sm">{student.name}</span>
            </div>
            <div className="py-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 text-sm block mb-1">মাসভিত্তিক জমা</span>
              {successData.months.map((item) => (
                <div key={`${item.year}-${item.month}`} className="flex justify-between text-sm py-0.5">
                  <span>{MONTHS[item.month - 1]} {toBangla(item.year)}</span>
                  <span className="font-semibold">৳{toBangla(item.amount)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between py-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 text-sm">পরিমাণ</span>
              <span className="font-bold text-emerald-600 text-base">
                ৳{toBangla(successData.amount)}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-500 text-sm">রসিদ নম্বর</span>
              <span className="font-semibold text-slate-900 dark:text-white text-xs">
                {successData.receiptNo}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Link
              href={`/dashboard/fees/receipt?id=${successData.paymentId}&print=1`}
              className="block w-full py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition"
            >
              রসিদ প্রিন্ট করুন (A5)
            </Link>
            <Link
              href={`/dashboard/fees/receipt?id=${successData.paymentId}`}
              className="block w-full py-3 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold transition"
            >
              শুধু রসিদ দেখুন
            </Link>
            <Link
              href="/dashboard/fees"
              className="block w-full py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold transition"
            >
              আরেকজনের বেতন নিন
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== মূল পেজ ==================== */
  return (
    <div className="max-w-2xl mx-auto px-3 sm:px-4 pt-4 pb-6">
      <Link
        href="/dashboard/fees"
        className="inline-flex items-center gap-2 text-brand-600 dark:text-brand-400 text-sm font-medium mb-4 hover:gap-3 transition-all"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        তালিকায় ফিরে যান
      </Link>

      <div className="text-center mb-5">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-1">
          বেতন আদায়
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          নিচের তথ্য যাচাই করে বেতন জমা করুন
        </p>
      </div>

      {/* শিক্ষার্থীর তথ্য */}
      <div className="bg-gradient-to-br from-brand-600 to-purple-600 rounded-3xl p-5 mb-4 text-white shadow-lg">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] opacity-80 mb-1">শিক্ষার্থীর নাম</div>
            <h2 className="text-xl font-bold truncate">{student.name}</h2>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs opacity-90 mt-2">
              <span>{student.class_name}</span>
              {student.section && <span>• {student.section}</span>}
              {student.roll && <span>• রোল {student.roll}</span>}
              {student.student_id && <span>• আইডি {student.student_id}</span>}
            </div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
        </div>

        {student.guardian_name && (
          <div className="text-xs opacity-85 pt-3 border-t border-white/20">
            অভিভাবক: {student.guardian_name}
            {student.guardian_phone && ` (${student.guardian_phone})`}
          </div>
        )}
      </div>

      {/* মাসিক হিসাব */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 mb-4 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          {MONTHS[currentMonth - 1]} {toBangla(currentYear)} মাসের হিসাব
        </h3>
        <div className="grid grid-cols-3 gap-2">
          <div className="text-center">
            <div className="text-[10px] text-slate-500 mb-1">প্রাপ্য</div>
            <div className="text-base font-bold text-slate-900 dark:text-white">
              ৳{toBangla(payable)}
            </div>
          </div>
          <div className="text-center border-x border-slate-100 dark:border-slate-800">
            <div className="text-[10px] text-slate-500 mb-1">জমা হয়েছে</div>
            <div className="text-base font-bold text-emerald-600">
              ৳{toBangla(paidThisMonth)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[10px] text-slate-500 mb-1">বাকি</div>
            <div className={`text-base font-bold ${remaining > 0 ? "text-red-600" : "text-slate-400"}`}>
              ৳{toBangla(remaining)}
            </div>
          </div>
        </div>

        {currentMonthPayments.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 mb-2">এই মাসের পূর্বের পেমেন্ট:</div>
            <div className="space-y-1.5">
              {currentMonthPayments.map((p, i) => (
                <div key={i} className="flex justify-between text-xs">
                  <span className="text-slate-500">{p.payment_date}</span>
                  <span className="font-semibold text-emerald-600">৳{toBangla(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-3 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* পেমেন্ট ফর্ম */}
      <form onSubmit={handlePayment} className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          পেমেন্ট তথ্য
        </h3>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">বকেয়া মাস নির্বাচন করুন</label>
            <span className="text-[11px] text-slate-500">{toBangla(dueMonths.length)}টি মাস বকেয়া</span>
          </div>
          {dueMonths.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">বর্তমানে কোনো বকেয়া মাস নেই।</div>
          ) : (
            <div className="space-y-2">
              {dueMonths.map((item) => {
                const key = `${item.year}-${item.month}`;
                const selected = Object.prototype.hasOwnProperty.call(selectedAmounts, key);
                return (
                  <div key={key} className={`rounded-xl border p-3 transition ${selected ? "border-brand-500 bg-brand-50/70 dark:bg-brand-900/20" : "border-slate-200 dark:border-slate-700"}`}>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={selected} onChange={(e) => setSelectedAmounts((old) => {
                        const next = { ...old };
                        if (e.target.checked) next[key] = String(item.due);
                        else delete next[key];
                        return next;
                      })} className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                      <span className="flex-1 min-w-0">
                        <span className="flex justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                          {MONTHS[item.month - 1]} {toBangla(item.year)}
                          <span className="text-red-600">বাকি ৳{toBangla(item.due)}</span>
                        </span>
                        <span className="mt-1 block text-[11px] text-slate-500">মাসিক প্রাপ্য ৳{toBangla(payable)} · আগে জমা ৳{toBangla(item.paid)}</span>
                      </span>
                    </label>
                    {selected && (
                      <div className="mt-3">
                        <label className="block text-[11px] text-slate-500 mb-1">এই মাসে এখন জমা নিচ্ছেন</label>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-slate-500">৳</span>
                          <input type="number" min="1" value={selectedAmounts[key]} onChange={(e) => setSelectedAmounts((old) => ({ ...old, [key]: e.target.value }))} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white" />
                          <button type="button" onClick={() => setSelectedAmounts((old) => ({ ...old, [key]: String(item.due) }))} className="shrink-0 rounded-lg bg-slate-100 dark:bg-slate-700 px-2.5 py-2 text-[11px]">সম্পূর্ণ</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mb-4 rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
          <div className="flex justify-between text-xs text-slate-500"><span>নির্বাচিত মাস</span><span>{toBangla(selectedRows.length)}টি</span></div>
          <div className="mt-1 flex justify-between items-center">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">মোট জমা</span>
            <span className="text-xl font-bold text-brand-700 dark:text-brand-400">৳{toBangla(selectedTotal)}</span>
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            কীভাবে টাকা দিচ্ছেন?
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {[
              { value: "cash", label: "নগদ" },
              { value: "bkash", label: "বিকাশ" },
              { value: "nagad", label: "Nagad" },
              { value: "bank", label: "ব্যাংক" },
              { value: "other", label: "অন্যান্য" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPaymentMethod(opt.value)}
                className={`px-2 py-2.5 rounded-xl text-xs font-medium transition border-2 ${
                  paymentMethod === opt.value
                    ? "bg-brand-600 text-white border-brand-600"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-transparent hover:border-slate-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-5">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            নোট (ঐচ্ছিক)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="যেমন: বাকি পরে দেবে"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading || !selectedRows.length || selectedRows.some((item) => !Number.isFinite(item.amount) || item.amount <= 0)}
          className="w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-base font-semibold shadow-md shadow-brand-500/25 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              সংরক্ষণ হচ্ছে...
            </>
          ) : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              ৳{toBangla(selectedTotal)} জমা নিন
            </>
          )}
        </button>

        <p className="text-[11px] text-slate-400 text-center mt-3">
          সাবমিট করলে স্বয়ংক্রিয়ভাবে রসিদ তৈরি হবে
        </p>
      </form>
    </div>
  );
}
