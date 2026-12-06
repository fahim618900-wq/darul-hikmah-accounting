"use client";

import { useState } from "react";
import Link from "next/link";
import { numberToBanglaWords, toBanglaDigits, formatDateBangla } from "@/lib/number-to-bangla-words";

type Payment = {
  id: number;
  student_id: number;
  month: number;
  year: number;
  amount: number;
  payment_date: string;
  receipt_no: string | null;
  payment_method: string;
  note: string | null;
  created_at: string;
};

type Student = {
  id: number;
  name: string;
  student_id: string | null;
  class_name: string;
  section: string | null;
  roll: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  address: string | null;
  monthly_fee: number;
  discount: number;
  admission_date?: string | null;
  status?: string | null;
};

const MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

export default function ReceiptPage({
  payment,
  student,
  userName,
  monthPaidTotal,
}: {
  payment: Payment;
  student: Student;
  userName: string;
  monthPaidTotal: number;
}) {
  const [preparedBy, setPreparedBy] = useState(userName);

  const methodLabels: Record<string, string> = {
    cash: "নগদ",
    bkash: "বিকাশ",
    nagad: "নগদ (Nagad)",
    bank: "ব্যাংক",
    online: "অনলাইন",
    card: "কার্ড",
  };
  const paymentMethod = methodLabels[payment.payment_method] || "অন্যান্য";
  const monthlyFee = Number(student.monthly_fee || 0);
  const discount = Number(student.discount || 0);
  const netFee = Math.max(0, monthlyFee - discount);
  const monthDue = Math.max(0, netFee - Number(monthPaidTotal || 0));
  const amountWords = numberToBanglaWords(Number(payment.amount || 0));
  const date = new Date(payment.payment_date);
  const dayName = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"][date.getDay()];

  return (
    <>
      <div className="no-print max-w-4xl mx-auto px-4 pt-5 pb-3">
        <Link href="/dashboard/fees-status" className="inline-flex items-center gap-2 text-brand-600 dark:text-brand-400 text-sm font-medium mb-4">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
          পেমেন্ট তালিকায় ফিরে যান
        </Link>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="min-w-[210px] flex-1">
              <span className="mb-1 block text-xs font-semibold text-slate-500">গ্রহণকারীর নাম</span>
              <input value={preparedBy} onChange={(e) => setPreparedBy(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </label>
            <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              প্রিন্ট / PDF
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">রসিদটি A5 মাপের; A4 কাগজে একটি পাতার মধ্যেই প্রিন্ট হবে। প্রিন্ট ডায়ালগে A4 Portrait নির্বাচন করুন।</p>
        </div>
      </div>

      <div className="receipt-print-sheet">
        <article className="receipt-a5">
          <header className="receipt-header">
            <div className="receipt-logo" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none">
                <path d="M5 20 24 6l19 14v21H5V20Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/>
                <path d="M18 41V25h12v16M12 20h24" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
              </svg>
            </div>
            <div className="receipt-school">
              <div className="receipt-school-en">DARUL HIKMAH MODEL MADRASA</div>
              <h1>দারুল হিকমাহ মডেল মাদ্রাসা</h1>
              <p>হালুয়াঘাট রোড, ইসলামী ব্যাংকের বিপরীত পার্শ্বে, ফুলপুর, ময়মনসিংহ</p>
              <p>মোবাইল: ০১৯৭০-৫১৭৫৬৬ · ০১৭২৫-৭৬৬০৯২</p>
            </div>
          </header>

          <div className="receipt-title-row">
            <div>
              <div className="receipt-title">পেমেন্ট রসিদ</div>
              <div className="receipt-title-sub">শিক্ষার্থী ফি জমার প্রমাণপত্র</div>
            </div>
            <div className="paid-stamp">
              <svg viewBox="0 0 20 20" fill="none"><path d="m4 10 4 4 8-9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              পরিশোধিত
            </div>
          </div>

          <section className="receipt-identifiers">
            <div><span>রসিদ নম্বর</span><strong className="receipt-number">{payment.receipt_no || "—"}</strong></div>
            <div><span>জমার তারিখ</span><strong>{formatDateBangla(payment.payment_date)}</strong><small>{dayName}</small></div>
            <div><span>পেমেন্ট আইডি</span><strong>{toBanglaDigits(payment.id)}</strong></div>
          </section>

          <section className="receipt-section">
            <h2><span className="section-index">০১</span> শিক্ষার্থীর পরিচিতি</h2>
            <div className="student-grid">
              <div className="student-main"><span>শিক্ষার্থীর নাম</span><strong>{student.name || "—"}</strong></div>
              <div><span>শিক্ষার্থী আইডি</span><strong>{student.student_id || "—"}</strong></div>
              <div><span>শ্রেণি</span><strong>{student.class_name || "—"}{student.section ? " · " + student.section : ""}</strong></div>
              <div><span>রোল নম্বর</span><strong>{student.roll || "—"}</strong></div>
              <div><span>অভিভাবকের নাম</span><strong>{student.guardian_name || "—"}</strong></div>
              <div><span>অভিভাবকের মোবাইল</span><strong>{student.guardian_phone || "—"}</strong></div>
              {student.address && <div className="student-address"><span>ঠিকানা</span><strong>{student.address}</strong></div>}
            </div>
          </section>

          <section className="receipt-section">
            <h2><span className="section-index">০২</span> ফি ও পেমেন্টের বিবরণ</h2>
            <table className="receipt-table">
              <thead><tr><th>বিবরণ</th><th>হিসাব</th><th className="amount-cell">টাকা (৳)</th></tr></thead>
              <tbody>
                <tr><td>মাসিক বেতন</td><td>{MONTHS[payment.month - 1]} {toBanglaDigits(payment.year)}</td><td className="amount-cell">{toBanglaDigits(monthlyFee)}</td></tr>
                <tr><td>বিশেষ ছাড়</td><td>প্রযোজ্য ছাড়</td><td className="amount-cell">− {toBanglaDigits(discount)}</td></tr>
                <tr className="net-row"><td colSpan={2}>ছাড়ের পর মাসিক প্রাপ্য</td><td className="amount-cell">{toBanglaDigits(netFee)}</td></tr>
                <tr className="paid-row"><td>এই রসিদে জমা</td><td>{paymentMethod}</td><td className="amount-cell">{toBanglaDigits(payment.amount)}</td></tr>
              </tbody>
            </table>
            <div className="receipt-balance">
              <div><span>এই মাসে মোট জমা</span><strong>৳ {toBanglaDigits(monthPaidTotal)}</strong></div>
              <div><span>এই মাসের অবশিষ্ট</span><strong>৳ {toBanglaDigits(monthDue)}</strong></div>
            </div>
          </section>

          <div className="amount-in-words"><span>কথায়:</span><strong>{amountWords} টাকা মাত্র</strong></div>

          <section className="payment-extra">
            <div><span>পেমেন্টের মাধ্যম</span><strong>{paymentMethod}</strong></div>
            <div><span>প্রযোজ্য মাস</span><strong>{MONTHS[payment.month - 1]} {toBanglaDigits(payment.year)}</strong></div>
            <div><span>গ্রহণকারীর নাম</span><strong>{preparedBy || "—"}</strong></div>
            {payment.note && <div className="payment-note"><span>মন্তব্য</span><strong>{payment.note}</strong></div>}
          </section>

          <div className="receipt-signatures">
            <div><span className="signature-rule"/><strong>শিক্ষার্থী / অভিভাবক</strong><small>স্বাক্ষর</small></div>
            <div><span className="signature-rule"/><strong>{preparedBy || "হিসাব শাখা"}</strong><small>গ্রহণকারীর স্বাক্ষর</small></div>
            <div><span className="signature-rule"/><strong>অফিস কর্তৃপক্ষ</strong><small>অনুমোদন / সিল</small></div>
          </div>

          <footer className="receipt-footer">
            <strong>রসিদটি সংরক্ষণ করুন</strong>
            <span>যেকোনো তথ্য যাচাই বা সংশোধনের জন্য রসিদ নম্বরসহ মাদ্রাসা অফিসে যোগাযোগ করুন।</span>
            <small>দারুল হিকমাহ মডেল মাদ্রাসা · ফুলপুর, ময়মনসিংহ</small>
          </footer>
        </article>
      </div>

      <style jsx>{`
        .receipt-print-sheet{width:210mm;min-height:297mm;margin:0 auto 28px;padding:43.5mm 31mm;box-sizing:border-box;background:#f1f5f9;display:flex;align-items:flex-start;justify-content:center}
        .receipt-a5{width:148mm;height:210mm;min-height:210mm;max-height:210mm;box-sizing:border-box;background:#fff;color:#172033;border:1px solid #d7dee8;padding:7mm 7.5mm 6mm;display:flex;flex-direction:column;overflow:hidden;font-family:"Noto Sans Bengali","Inter",sans-serif;position:relative}
        .receipt-header{display:flex;align-items:center;gap:9px;padding-bottom:7px;border-bottom:2px solid #0f766e;flex:none}
        .receipt-logo{width:43px;height:43px;flex:none;border:1.5px solid #0f766e;border-radius:10px;padding:5px;color:#0f766e}
        .receipt-logo svg{width:100%;height:100%}
        .receipt-school{min-width:0;flex:1;text-align:center}
        .receipt-school-en{font:700 7px Inter,sans-serif;letter-spacing:1.1px;color:#0f766e}
        .receipt-school h1{font-size:15px;line-height:1.35;font-weight:800;margin:2px 0;color:#0f172a}
        .receipt-school p{font-size:7.2px;line-height:1.45;color:#475569;margin:1px 0}
        .receipt-title-row{display:flex;justify-content:space-between;align-items:center;padding:7px 0 6px;border-bottom:1px solid #dbe3ea;flex:none}
        .receipt-title{font-size:16px;font-weight:800;line-height:1.25;color:#0f766e}
        .receipt-title-sub{font-size:7.5px;color:#64748b;margin-top:1px}
        .paid-stamp{display:flex;align-items:center;gap:3px;border:1px solid #0f766e;border-radius:4px;padding:3px 7px;color:#0f766e;font-size:8px;font-weight:800}
        .paid-stamp svg{width:12px;height:12px}
        .receipt-identifiers{display:grid;grid-template-columns:1.15fr 1fr .8fr;gap:5px;padding:7px 0;flex:none}
        .receipt-identifiers>div{min-width:0;padding:5px 6px;border:1px solid #dce5e9;border-radius:4px;background:#f8fafc}
        .receipt-identifiers span,.student-grid span,.payment-extra span{display:block;font-size:7px;color:#64748b;margin-bottom:2px}
        .receipt-identifiers strong{display:block;font-size:8.5px;line-height:1.35;color:#0f172a;overflow-wrap:anywhere}
        .receipt-identifiers small{display:block;font-size:6.5px;color:#64748b}
        .receipt-identifiers .receipt-number{font:800 9px Inter,sans-serif;color:#0f766e}
        .receipt-section{margin-top:6px;flex:none}
        .receipt-section h2{display:flex;align-items:center;gap:5px;font-size:9px;font-weight:800;color:#0f766e;border-bottom:1px solid #dce5e9;padding-bottom:3px;margin:0 0 5px}
        .section-index{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:4px;background:#e6f4f2;color:#0f766e;font-size:7px}
        .student-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}
        .student-grid>div{min-width:0;border-bottom:1px dotted #d8e0e8;padding:2px 0}
        .student-grid strong{display:block;font-size:8.2px;line-height:1.35;font-weight:700;color:#1e293b;overflow-wrap:anywhere}
        .student-grid .student-main{grid-column:span 2}
        .student-grid .student-main strong{font-size:10px;color:#0f172a}
        .student-grid .student-address{grid-column:span 2}
        .receipt-table{width:100%;border-collapse:collapse;font-size:7.7px}
        .receipt-table th{background:#eaf3f2;color:#174d49;font-size:7.2px;font-weight:800;text-align:left;padding:5px;border:1px solid #cbdedb}
        .receipt-table td{padding:4px 5px;border:1px solid #dce5e9;line-height:1.3}
        .receipt-table .amount-cell{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
        .receipt-table .net-row{background:#f8fafc;font-weight:700}
        .receipt-table .paid-row{background:#effaf7;font-weight:800;color:#0f766e}
        .receipt-balance{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:5px}
        .receipt-balance>div{display:flex;justify-content:space-between;gap:4px;padding:4px 6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:3px}
        .receipt-balance span{font-size:7px;color:#64748b}
        .receipt-balance strong{font-size:8px;color:#0f172a}
        .amount-in-words{display:flex;gap:5px;align-items:flex-start;margin-top:7px;padding:6px 7px;border:1px dashed #91b8b2;border-radius:4px;background:#fbfefd;flex:none}
        .amount-in-words span{font-size:7.5px;font-weight:800;color:#0f766e;white-space:nowrap}
        .amount-in-words strong{font-size:8px;color:#1e293b;line-height:1.4}
        .payment-extra{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px 8px;margin-top:6px;flex:none}
        .payment-extra>div{min-width:0}
        .payment-extra strong{display:block;font-size:7.6px;color:#1e293b;overflow-wrap:anywhere}
        .payment-extra .payment-note{grid-column:span 3;padding:4px 6px;background:#fffbeb;border-left:2px solid #d97706}
        .receipt-signatures{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:auto;padding:12px 0 8px;flex:none}
        .receipt-signatures>div{text-align:center;min-width:0}
        .signature-rule{display:block;border-top:1px solid #64748b;margin-bottom:4px}
        .receipt-signatures strong{display:block;font-size:7px;color:#334155;overflow-wrap:anywhere}
        .receipt-signatures small{display:block;font-size:6.5px;color:#64748b;margin-top:1px}
        .receipt-footer{border-top:1px solid #dce5e9;padding-top:5px;text-align:center;display:flex;flex-direction:column;gap:2px;flex:none}
        .receipt-footer strong{font-size:7.5px;color:#0f766e}
        .receipt-footer span{font-size:6.5px;color:#64748b;line-height:1.35}
        .receipt-footer small{font-size:6.2px;color:#94a3b8}
        @media screen{.receipt-a5{box-shadow:0 12px 35px rgba(15,23,42,.12)}}
        @media print{
          @page{size:A4 portrait;margin:0}
          html,body{width:210mm!important;min-height:297mm!important;margin:0!important;padding:0!important;background:#fff!important}
          .receipt-print-sheet{width:210mm!important;height:297mm!important;min-height:297mm!important;margin:0!important;padding:43.5mm 31mm!important;background:#fff!important;display:flex!important;align-items:flex-start!important;justify-content:center!important;break-after:avoid!important;page-break-after:avoid!important}
          .receipt-a5{width:148mm!important;height:210mm!important;min-height:210mm!important;max-height:210mm!important;margin:0!important;border:1px solid #d7dee8!important;box-shadow:none!important;overflow:hidden!important;print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}
          .no-print{display:none!important}
        }
        @media(max-width:760px){.receipt-print-sheet{width:100%;min-height:auto;padding:12px;overflow:auto;justify-content:flex-start}.receipt-a5{flex:none;transform-origin:top left}}
      `}</style>
    </>
  );
}
