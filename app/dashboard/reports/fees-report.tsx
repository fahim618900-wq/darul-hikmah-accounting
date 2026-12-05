"use client";

import { useState, useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ComposedChart } from "recharts";
import {
  isFeePaymentForMonth,
  isFeePaymentForPeriodRange,
  lastDayOfMonth,
  feePeriodsInRange,
  buildPaymentIndex,
  summarizeStudentFees,
  isStudentRelevantForPeriod,
} from "@/lib/financial";

type Student = {
  id: number;
  student_id: string | null;
  name: string;
  class_name: string;
  roll: string | null;
  section: string | null;
  monthly_fee: number;
  discount: number;
  admission_date?: string | null;
  photo_url?: string | null;
};

type Payment = {
  id: number;
  student_id: number;
  month: number;
  year: number;
  amount: number;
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

function todayBangla(): string {
  const d = new Date();
  return `${toBangla(d.getDate())}/${toBangla(d.getMonth() + 1)}/${toBangla(d.getFullYear())}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${toBangla(d.getDate())}/${toBangla(d.getMonth() + 1)}/${toBangla(d.getFullYear())}`;
}

function firstOfMonthISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function lastOfMonthISO(): string {
  const d = new Date();
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return lastDayOfMonth(d.getFullYear(), d.getMonth() + 1);
}

type FilterMode = "month" | "range";

export default function FeesReport({
  students,
  payments,
  classes,
  preparedBy,
}: {
  students: Student[];
  payments: Payment[];
  classes: string[];
  preparedBy: string;
}) {
  const now = new Date();
  const [filterMode, setFilterMode] = useState<FilterMode>("month");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [fromDate, setFromDate] = useState(firstOfMonthISO());
  const [toDate, setToDate] = useState(lastOfMonthISO());
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid" | "partial">("all");
  const [search, setSearch] = useState("");

  // ফিল্টার করা পেমেন্ট
  const filteredPayments = useMemo(() => {
    if (filterMode === "month") {
      return payments.filter((p) => isFeePaymentForMonth(p, month, year));
    } else {
      return payments.filter((p) => isFeePaymentForPeriodRange(p, fromDate, toDate));
    }
  }, [payments, filterMode, month, year, fromDate, toDate]);

  // শিক্ষার্থীভিত্তিক হিসাব — ভর্তির মাস থেকে শুরু, প্রতি মাসের হিসাব আলাদাভাবে
  const reportPeriods = useMemo(
    () => filterMode === "month" ? [{ month, year }] : feePeriodsInRange(fromDate, toDate),
    [filterMode, month, year, fromDate, toDate]
  );

  const rows = useMemo(() => {
    const periods = reportPeriods;
    const paymentIndex = buildPaymentIndex(filteredPayments);

    return students
      .map((s) => {
        const summary = summarizeStudentFees(s, periods, paymentIndex);
        const sp = filteredPayments.filter((p) => p.student_id === s.id);
        const sorted = [...sp].sort(
          (a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()
        );
        const lastReceiptNo = sorted[0]?.receipt_no || null;

        return {
          student: s,
          payable: summary.payable,
          paid: summary.paid,
          due: summary.due,
          status: summary.status,
          lastReceiptNo,
          relevant: isStudentRelevantForPeriod(summary),
          monthlyBreakdown: periods.map((period) => {
            const monthSummary = summarizeStudentFees(s, [period], paymentIndex);
            return { ...period, payable: monthSummary.payable, paid: monthSummary.paid, due: monthSummary.due };
          }),
        };
      })
      // সময়কালে ভর্তি হয়নি (এবং কোনো টাকাও জমা নেই) — তালিকায় আসবে না
      .filter((r) => r.relevant);
  }, [students, filteredPayments, reportPeriods]);

  const filtered = rows.filter((r) => {
    if (classFilter && r.student.class_name !== classFilter) return false;
    if (statusFilter === "paid" && r.status !== "paid") return false;
    if (statusFilter === "unpaid" && r.status === "paid") return false;
    if (statusFilter === "partial" && r.status !== "partial") return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.student.name.toLowerCase().includes(q) ||
        (r.student.student_id || "").toLowerCase().includes(q) ||
        (r.student.roll || "").toLowerCase().includes(q) ||
        (r.lastReceiptNo || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPayable = filtered.reduce((s, r) => s + r.payable, 0);
  const totalPaid = filtered.reduce((s, r) => s + r.paid, 0);
  const totalDue = filtered.reduce((s, r) => s + r.due, 0);

  // গ্রাফের সব হিসাব মূল রিপোর্টের একই financial helper ও payment data থেকে তৈরি
  const monthlyChartData = useMemo(() => {
    return MONTHS.map((name, index) => {
      const m = index + 1;
      const monthPayments = payments.filter((p) => p.month === m && p.year === year);
      const paymentIndex = buildPaymentIndex(monthPayments);
      const period = [{ month: m, year }];
      const totals = students.reduce((acc, student) => {
        const summary = summarizeStudentFees(student, period, paymentIndex);
        acc.payable += summary.payable;
        acc.due += summary.due;
        return acc;
      }, { payable: 0, due: 0 });
      const paid = monthPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      return { month: name.slice(0, 3), প্রাপ্য: totals.payable, আদায়: paid, বকেয়া: totals.due };
    });
  }, [students, payments, year]);

  const histogramData = useMemo(() => {
    const buckets = [
      { range: "০", min: 0, max: 0 },
      { range: "১–৫০০", min: 1, max: 500 },
      { range: "৫০১–১০০০", min: 501, max: 1000 },
      { range: "১০০১–২০০০", min: 1001, max: 2000 },
      { range: "২০০১–৩০০০", min: 2001, max: 3000 },
      { range: "৩০০১+", min: 3001, max: Infinity },
    ];
    return buckets.map((bucket) => ({
      range: bucket.range,
      গণসংখ্যা: filtered.filter((row) => bucket.max === 0 ? row.due === 0 : row.due >= bucket.min && row.due <= bucket.max).length,
    }));
  }, [filtered]);

  const classChartData = useMemo(() => {
    const grouped = new Map<string, { শ্রেণি: string; প্রাপ্য: number; আদায়: number; বকেয়া: number; শিক্ষার্থী: number }>();
    filtered.forEach((row) => {
      const key = row.student.class_name || "অনির্ধারিত";
      const item = grouped.get(key) || { শ্রেণি: key, প্রাপ্য: 0, আদায়: 0, বকেয়া: 0, শিক্ষার্থী: 0 };
      item.প্রাপ্য += row.payable;
      item.আদায় += row.paid;
      item.বকেয়া += row.due;
      item.শিক্ষার্থী += 1;
      grouped.set(key, item);
    });
    return Array.from(grouped.values()).sort((a, b) => a.শ্রেণি.localeCompare(b.শ্রেণি, "bn"));
  }, [filtered]);

  const formatChartValue = (value: number) => "৳" + toBangla(Math.round(value).toLocaleString("en-US"));
  const chartTooltipStyle = { borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 12 };

  const statusText =
    statusFilter === "all" ? "All" :
    statusFilter === "paid" ? "Paid" :
    statusFilter === "unpaid" ? "Unpaid" : "Partial";

  const filterLabel =
    filterMode === "month"
      ? `${MONTHS[month - 1]} ${toBangla(year)}`
      : `${formatDate(fromDate)} — ${formatDate(toDate)}`;

  function handlePrint() {
    document.body.classList.add("printing-fees-report");
    const cleanup = () => document.body.classList.remove("printing-fees-report");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  function handleDownloadHtml() {
    const printContent = document.querySelector(".fees-report-print");
    const chartContent = document.querySelector(".fees-report-charts");
    if (!printContent) return;
    const clone = printContent.cloneNode(true) as HTMLElement;
    clone.classList.remove("hidden", "print:block");
    if (chartContent) {
      const chartClone = chartContent.cloneNode(true) as HTMLElement;
      chartClone.querySelectorAll(".recharts-responsive-container").forEach((node) => {
        (node as HTMLElement).style.width = "100%";
      });
      clone.insertBefore(chartClone, clone.firstChild);
    }
    const styles = `
      @page{size:A4 landscape;margin:7mm}
      *{box-sizing:border-box}
      html,body{margin:0;padding:0;background:#fff;color:#172033;font-family:"Kalpurush","Inter","Noto Sans Bengali",Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{padding:0;font-size:11px;line-height:1.4}
      h1,h2,h3,p{margin-top:0}
      .fees-report-charts{display:block!important;width:100%;margin:0 0 7mm!important}
      .fees-report-charts>div:first-child{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px!important;margin-bottom:7px}
      .fees-report-charts>div:first-child>div{padding:8px!important;border:1px solid #d8e0e8;border-radius:7px;background:#f8fafc}
      .fees-report-charts .grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important}
      .fees-report-charts .rounded-2xl{padding:8px!important;border:1px solid #d8e0e8;border-radius:7px;background:#fff;break-inside:avoid}
      .fees-report-charts h3{font-size:12px;font-weight:700;margin:0 0 3px}
      .fees-report-charts p{font-size:9px;margin:0 0 4px;color:#526174}
      .fees-report-charts .print-chart{height:155px!important;min-height:155px!important}
      .fees-report-charts .recharts-responsive-container{width:100%!important;height:100%!important}
      .fees-report-charts svg{max-width:100%;overflow:visible}
      .fees-report-print{display:block!important;visibility:visible!important;width:100%;margin:0;padding:0}
      .fees-report-header{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid #176b63;padding:0 0 6px;margin:0 0 7px}
      .fees-report-header h1{font-size:19px;line-height:1.2;font-weight:700;color:#125e57;margin:0 0 3px}
      .fees-report-header p{font-size:10px;margin:0;color:#526174}
      .fees-report-meta{display:grid;grid-template-columns:repeat(2,max-content);gap:3px 14px;font-size:9px;text-align:left}
      .fees-report-summary{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 9px;margin:0 0 7px;background:#eef5f4;border:1px solid #cbdedb;border-radius:5px;font-size:10px}
      .fees-report-summary b{font-size:11px;color:#132d2a}
      .fees-report-table-wrap{width:100%;margin:0}
      .fees-report-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9px;line-height:1.3}
      .fees-report-table th,.fees-report-table td{border:1px solid #aebbc5;padding:4px 3px;vertical-align:middle}
      .fees-report-table th{background:#176b63;color:#fff;text-align:center;font-size:9px;font-weight:700}
      .fees-report-table thead{display:table-header-group}
      .fees-report-table tfoot{display:table-row-group}
      .fees-report-table tbody tr:nth-child(even){background:#f6f9f8}
      .fees-report-table tr{break-inside:avoid;page-break-inside:avoid}
      .fees-report-table th:first-child,.fees-report-table td:first-child{width:7mm}
      .fees-report-student{width:55mm}
      .fees-report-student-inner{display:flex;align-items:center;gap:6px;min-width:0}
      .fees-report-student img,.fees-report-avatar{width:29px;height:29px;border-radius:50%;object-fit:cover;flex:none}
      .fees-report-avatar{display:flex;align-items:center;justify-content:center;background:#e4f0ef;color:#176b63;font-size:13px;font-weight:700}
      .fees-report-student strong{display:block;font-size:10px;line-height:1.3;color:#142b29}
      .fees-report-student small{display:block;font-size:8px;line-height:1.35;color:#526174;overflow-wrap:anywhere}
      .fees-report-month-head,.fees-report-month-sub{min-width:10mm}
      .fees-report-month-cell{font-size:8px;line-height:1.45;text-align:center;white-space:nowrap}
      .fees-report-month-cell span{display:block}
      .fees-report-paid{color:#08764f;font-weight:600}
      .fees-report-due{color:#b42332;font-weight:600}
      .fees-report-number{text-align:right;white-space:nowrap;font-size:9px;font-weight:600}
      .fees-report-center{text-align:center}
      .fees-report-table tfoot td{background:#eaf1f0;font-weight:700;color:#172b29}
      .fees-report-signatures{display:flex;justify-content:space-around;gap:20px;margin:11mm 0 0;font-size:9px}
      .fees-report-signatures span{min-width:38mm;text-align:center;border-top:1px solid #526174;padding-top:4px}
      @media print{body{padding:0}.fees-report-charts{break-inside:auto}.fees-report-table{page-break-inside:auto}}
    `;
    const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>বেতন আদায় রিপোর্ট</title><link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Noto+Sans+Bengali:wght@300;400;500;600;700&display=swap" rel="stylesheet"><link href="https://fonts.maateen.me/kalpurush/font.css" rel="stylesheet"><style>${styles}</style></head><body>${clone.innerHTML}</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fees-report-${new Date().toISOString().slice(0,10)}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      {/* ============ স্ক্রিনে ফিল্টার ============ */}
      <div className="no-print bg-white dark:bg-slate-900 rounded-2xl p-4 mb-4 border border-slate-200 dark:border-slate-800 shadow-sm">
        {/* ফিল্টার মোড ট্যাব */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-3">
          <button
            onClick={() => setFilterMode("month")}
            className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              filterMode === "month"
                ? "bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            📅 মাস অনুযায়ী
          </button>
          <button
            onClick={() => setFilterMode("range")}
            className={`py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
              filterMode === "range"
                ? "bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            📆 তারিখ রেঞ্জ
          </button>
        </div>

        {filterMode === "month" ? (
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">মাস</label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              >
                {MONTHS.map((m, i) => (
                  <option key={i} value={i + 1}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">বছর</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">শুরুর তারিখ</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">শেষ তারিখ</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
          >
            <option value="">সব শ্রেণি</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
          >
            <option value="all">All</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
          </select>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম / আইডি / রোল / রসিদ"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none col-span-2 sm:col-span-1"
          />
        </div>

        <div className="flex flex-wrap gap-3 items-center pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex gap-2 flex-1 flex-wrap">
            <SummaryBadge label="মোট" value={toBangla(filtered.length) + " জন"} color="#2563eb" />
            <SummaryBadge label="প্রাপ্য" value={"৳" + toBangla(totalPayable)} color="#1e40af" />
            <SummaryBadge label="জমা" value={"৳" + toBangla(totalPaid)} color="#15803d" />
            <SummaryBadge label="বাকি" value={"৳" + toBangla(totalDue)} color="#b91c1c" />
          </div>
          <div className="flex flex-wrap gap-2">
          <button
            onClick={handleDownloadHtml}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition"
          >
            HTML ডাউনলোড
          </button>
          <button
            onClick={handlePrint}
            className="px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition flex items-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            প্রিন্ট / PDF
          </button>
          </div>
        </div>
      </div>

      {/* ============ গ্রাফ ও পরিসংখ্যান ============ */}
      <section className="mb-4 space-y-4 print:break-inside-avoid fees-report-charts">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <p className="text-[11px] text-slate-500">মোট প্রাপ্য</p><p className="mt-1 text-lg font-bold text-slate-800 dark:text-white">{formatChartValue(totalPayable)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <p className="text-[11px] text-slate-500">মোট আদায়</p><p className="mt-1 text-lg font-bold text-emerald-600">{formatChartValue(totalPaid)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <p className="text-[11px] text-slate-500">মোট বকেয়া</p><p className="mt-1 text-lg font-bold text-rose-600">{formatChartValue(totalDue)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
            <p className="text-[11px] text-slate-500">অবশিষ্ট (প্রাপ্য − আদায়)</p><p className="mt-1 text-lg font-bold text-amber-600">{formatChartValue(totalPayable - totalPaid)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4">
            <div className="mb-3"><h3 className="text-sm font-bold text-slate-800 dark:text-white">মাসভিত্তিক আয় ও বকেয়া</h3><p className="text-[11px] text-slate-500">বছর {toBangla(year)} · বেতন আদায়ের মূল হিসাব অনুযায়ী</p></div>
            <div className="h-64 sm:h-72 print-chart">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyChartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => toBangla(v)} />
                  <Tooltip formatter={(v: number) => formatChartValue(v)} contentStyle={chartTooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="আদায়" fill="#10b981" radius={[4,4,0,0]} />
                  <Bar dataKey="বকেয়া" fill="#f97316" radius={[4,4,0,0]} />
                  <Line type="monotone" dataKey="প্রাপ্য" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4">
            <div className="mb-3"><h3 className="text-sm font-bold text-slate-800 dark:text-white">বকেয়ার আয়তলেখ ও গণসংখ্যা বহুভুজ</h3><p className="text-[11px] text-slate-500">বর্তমান ফিল্টারে থাকা শিক্ষার্থীদের বকেয়ার শ্রেণিবিন্যাস</p></div>
            <div className="h-64 sm:h-72 print-chart">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={histogramData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="range" tick={{ fontSize: 9 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="গণসংখ্যা" fill="#6366f1" radius={[4,4,0,0]} />
                  <Line type="monotone" dataKey="গণসংখ্যা" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4">
          <div className="mb-3"><h3 className="text-sm font-bold text-slate-800 dark:text-white">শ্রেণিভিত্তিক রিপোর্ট বিশ্লেষণ</h3><p className="text-[11px] text-slate-500">শিক্ষার্থী, প্রাপ্য, আদায় ও বকেয়া · বর্তমান ফিল্টার অনুসারে</p></div>
          <div className="h-64 sm:h-72 print-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="শ্রেণি" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => toBangla(v)} />
                <Tooltip formatter={(v: number) => formatChartValue(v)} contentStyle={chartTooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="প্রাপ্য" fill="#3b82f6" radius={[4,4,0,0]} />
                <Bar dataKey="আদায়" fill="#10b981" radius={[4,4,0,0]} />
                <Bar dataKey="বকেয়া" fill="#ef4444" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs min-w-[520px]">
              <thead><tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500"><th className="py-2 text-left">শ্রেণি</th><th className="py-2 text-right">শিক্ষার্থী</th><th className="py-2 text-right">প্রাপ্য</th><th className="py-2 text-right">আদায়</th><th className="py-2 text-right">বকেয়া</th></tr></thead>
              <tbody>{classChartData.map((item) => <tr key={item.শ্রেণি} className="border-b border-slate-100 dark:border-slate-800"><td className="py-2">{item.শ্রেণি}</td><td className="py-2 text-right">{toBangla(item.শিক্ষার্থী)}</td><td className="py-2 text-right">{formatChartValue(item.প্রাপ্য)}</td><td className="py-2 text-right text-emerald-600">{formatChartValue(item.আদায়)}</td><td className="py-2 text-right text-rose-600">{formatChartValue(item.বকেয়া)}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ============ স্ক্রিনে মোবাইল কার্ড ============ */}
      <div className="md:hidden space-y-2.5 mb-4 print:hidden">
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center text-slate-500 text-sm border border-slate-200 dark:border-slate-800">
            কোনো ফলাফল পাওয়া যায়নি
          </div>
        ) : (
          filtered.map((r) => {
            const sc =
              r.status === "paid"
                ? { bg: "#f0fdf4", text: "#15803d", badge: "#dcfce7", label: "Paid" }
                : r.status === "unpaid"
                ? { bg: "#fef2f2", text: "#b91c1c", badge: "#fee2e2", label: "Unpaid" }
                : { bg: "#fffbeb", text: "#b45309", badge: "#fef3c7", label: "Partial" };

            return (
              <div
                key={r.student.id}
                className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm"
                style={{ borderLeftWidth: "4px", borderLeftColor: sc.text }}
              >
                <div className="px-4 py-3 flex items-start justify-between gap-3" style={{ background: sc.bg }}>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px] font-semibold text-slate-900 truncate mb-1">
                      {r.student.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                      <span className="font-medium">{r.student.class_name}</span>
                      {r.student.roll && <span>• রোল {r.student.roll}</span>}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                    style={{ background: sc.badge, color: sc.text }}
                  >
                    {sc.label}
                  </span>
                </div>

                <div className="px-4 py-3 grid grid-cols-3 gap-2">
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 mb-0.5">প্রাপ্য</div>
                    <div className="text-[13px] font-bold text-slate-700 dark:text-slate-300">
                      ৳{toBangla(r.payable)}
                    </div>
                  </div>
                  <div className="text-center border-x border-slate-100 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400 mb-0.5">জমা</div>
                    <div className="text-[13px] font-bold text-emerald-600">
                      ৳{toBangla(r.paid)}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-slate-400 mb-0.5">বাকি</div>
                    <div className={`text-[13px] font-bold ${r.due > 0 ? "text-red-600" : "text-slate-400"}`}>
                      ৳{toBangla(r.due)}
                    </div>
                  </div>
                </div>

                {r.lastReceiptNo && (
                  <div className="px-4 pb-3 text-[10px] text-slate-400">
                    শেষ রসিদ: <span className="font-mono text-brand-600">{r.lastReceiptNo}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ============ স্ক্রিনে ডেস্কটপ টেবিল ============ */}
      <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden mb-4 print:hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-500">কোনো ফলাফল পাওয়া যায়নি</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">নং</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">নাম</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">শ্রেণি</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">রোল</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">নির্ধারিত</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">জমা</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">বাকি</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">স্ট্যাটাস</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">শেষ রসিদ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => {
                  const badge =
                    r.status === "paid" ? { bg: "#dcfce7", text: "#15803d", label: "Paid" }
                    : r.status === "unpaid" ? { bg: "#fee2e2", text: "#b91c1c", label: "Unpaid" }
                    : { bg: "#fef3c7", text: "#b45309", label: "Partial" };

                  return (
                    <tr key={r.student.id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="px-4 py-3 text-slate-500 text-xs">{toBangla(i + 1)}</td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{r.student.name}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                        {r.student.class_name}
                        {r.student.section && ` (${r.student.section})`}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{r.student.roll || "-"}</td>
                      <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">৳{toBangla(r.payable)}</td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-700">৳{toBangla(r.paid)}</td>
                      <td className={`px-4 py-3 text-right font-medium ${r.due > 0 ? "text-red-700" : "text-slate-400"}`}>
                        ৳{toBangla(r.due)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold" style={{ background: badge.bg, color: badge.text }}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-brand-600 dark:text-brand-400 font-mono">
                        {r.lastReceiptNo || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 dark:bg-slate-800 border-t-2 border-brand-600">
                  <td colSpan={4} className="px-4 py-3 text-right font-semibold text-slate-700 dark:text-slate-200">
                    সর্বমোট ({toBangla(filtered.length)} জন):
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white">৳{toBangla(totalPayable)}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700">৳{toBangla(totalPaid)}</td>
                  <td className="px-4 py-3 text-right font-bold text-red-700">৳{toBangla(totalDue)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ============ আধুনিক প্রিন্ট ও HTML রিপোর্ট ============ */}
      <div className="hidden print:block print-area fees-report-print">
        <header className="fees-report-header">
          <div>
            <h1>দারুল হিকমাহ মডেল মাদ্রাসা</h1>
            <p>হালুয়াঘাট রোড, ইসলামী ব্যাংকের বিপরীত পার্শ্বে, ফুলপুর, ময়মনসিংহ</p>
          </div>
          <div className="fees-report-meta">
            <span><b>রিপোর্ট:</b> বেতন আদায় ও বকেয়া</span>
            <span><b>সময়কাল:</b> {filterLabel}</span>
            <span><b>তৈরির তারিখ:</b> {todayBangla()}</span>
            <span><b>প্রস্তুতকারী:</b> {preparedBy || "—"}</span>
          </div>
        </header>
        <div className="fees-report-summary">
          <span>শিক্ষার্থী: <b>{toBangla(filtered.length)} জন</b></span>
          <span>মোট প্রাপ্য: <b>৳{toBangla(totalPayable)}</b></span>
          <span>মোট পরিশোধ: <b>৳{toBangla(totalPaid)}</b></span>
          <span>মোট বকেয়া: <b>৳{toBangla(totalDue)}</b></span>
        </div>
        <div className="fees-report-table-wrap">
          <table className="fees-report-table">
            <thead>
              <tr>
                <th rowSpan={2}>নং</th>
                <th rowSpan={2}>শিক্ষার্থীর তথ্য</th>
                {reportPeriods.map((period) => (
                  <th key={period.year + "-" + period.month} className="fees-report-month-head">
                    {MONTHS[period.month - 1]} {toBangla(period.year)}
                  </th>
                ))}
                <th colSpan={3}>সর্বমোট</th>
              </tr>
              <tr>
                {reportPeriods.map((period) => (
                  <th key={"sub-" + period.year + "-" + period.month} className="fees-report-month-sub">
                    জমা / বাকি
                  </th>
                ))}
                <th>প্রাপ্য</th><th>জমা</th><th>বাকি</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.student.id}>
                  <td className="fees-report-center">{toBangla(i + 1)}</td>
                  <td className="fees-report-student">
                    <div className="fees-report-student-inner">
                      {r.student.photo_url ? (
                        <img src={r.student.photo_url} alt="" />
                      ) : (
                        <span className="fees-report-avatar">{(r.student.name || "?").slice(0,1)}</span>
                      )}
                      <div>
                        <strong>{r.student.name}</strong>
                        <small>ID: {r.student.student_id || "—"} · {r.student.class_name}{r.student.section ? " (" + r.student.section + ")" : ""} · রোল {r.student.roll || "—"}</small>
                        <small>ভর্তি: {r.student.admission_date ? formatDate(r.student.admission_date) : "—"}</small>
                      </div>
                    </div>
                  </td>
                  {r.monthlyBreakdown.map((item) => (
                    <td key={item.year + "-" + item.month} className="fees-report-month-cell">
                      <span className="fees-report-paid">জ: ৳{toBangla(item.paid)}</span>
                      <span className="fees-report-due">ব: ৳{toBangla(item.due)}</span>
                    </td>
                  ))}
                  <td className="fees-report-number">{toBangla(r.payable)}</td>
                  <td className="fees-report-number fees-report-paid">{toBangla(r.paid)}</td>
                  <td className="fees-report-number fees-report-due">{toBangla(r.due)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>সর্বমোট ({toBangla(filtered.length)} জন)</td>
                {reportPeriods.map((period) => {
                  const p = filtered.reduce((sum, row) => {
                    const item = row.monthlyBreakdown.find((m) => m.month === period.month && m.year === period.year);
                    return sum + (item?.paid || 0);
                  }, 0);
                  const d = filtered.reduce((sum, row) => {
                    const item = row.monthlyBreakdown.find((m) => m.month === period.month && m.year === period.year);
                    return sum + (item?.due || 0);
                  }, 0);
                  return <td key={"total-" + period.year + "-" + period.month} className="fees-report-month-cell">জ: ৳{toBangla(p)}<br />ব: ৳{toBangla(d)}</td>;
                })}
                <td>{toBangla(totalPayable)}</td><td>{toBangla(totalPaid)}</td><td>{toBangla(totalDue)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <footer className="fees-report-signatures">
          <span>প্রস্তুতকারীর স্বাক্ষর</span><span>যাচাইকারীর স্বাক্ষর</span><span>অধ্যক্ষের স্বাক্ষর</span>
        </footer>
      </div>
    </>
  );
}

function SummaryBadge({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      className="px-3 py-1.5 rounded-xl flex items-center gap-2"
      style={{
        background: `${color}10`,
        border: `1px solid ${color}30`,
      }}
    >
      <span className="text-[10px] text-slate-500 dark:text-slate-400">{label}:</span>
      <span className="text-xs font-bold" style={{ color }}>{value}</span>
    </div>
  );
}
