"use client";

import { useEffect, useState } from "react";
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
  autoPrint = false,
}: {
  payment: Payment;
  student: Student;
  userName: string;
  monthPaidTotal: number;
  autoPrint?: boolean;
}) {
  const [preparedBy, setPreparedBy] = useState(userName);
  const [zoom, setZoom] = useState(1);

  // পেমেন্টের পর সরাসরি আসলে প্রিন্ট ডায়ালগ নিজে থেকেই খুলবে
  useEffect(() => {
    if (!autoPrint) return;
    let cancelled = false;
    const run = async () => {
      try { await (document as any).fonts?.ready; } catch { /* ignore */ }
      if (!cancelled) setTimeout(() => { if (!cancelled) window.print(); }, 300);
    };
    run();
    return () => { cancelled = true; };
  }, [autoPrint]);

  // ছোট স্ক্রিনে A5 রসিদ স্ক্রিনের মাপে ছোট করে দেখাই (প্রিন্টে প্রভাব নেই)
  useEffect(() => {
    const fit = () => {
      const a5px = 148 * 3.7795;
      setZoom(Math.min(1, (window.innerWidth - 24) / a5px));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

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
  const monthLabel = `${MONTHS[payment.month - 1]} ${toBanglaDigits(payment.year)}`;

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
          <p className="mt-2 text-[11px] text-slate-500">রসিদটি A5 মাপের সাদা-কালো। প্রিন্ট ডায়ালগে কাগজের মাপ A5 নির্বাচন করুন (নিজে থেকেই A5 সেট হবে), Margins: None।</p>
        </div>
      </div>

      <div className="receipt-screen-wrap" style={{ zoom }}>
        <article className="receipt-a5">
          <div className="rc-box">
            <table className="rc-t rc-head">
              <tbody>
                <tr>
                  <td className="rc-logo">
                    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
                      <path d="M5 20 24 6l19 14v21H5V20Z" stroke="#000" strokeWidth="2.4" strokeLinejoin="round"/>
                      <path d="M18 41V25h12v16M12 20h24" stroke="#000" strokeWidth="2.4" strokeLinecap="round"/>
                    </svg>
                  </td>
                  <td className="rc-school">
                    <div className="rc-en">DARUL HIKMAH MODEL MADRASA</div>
                    <h1>দারুল হিকমাহ মডেল মাদ্রাসা</h1>
                    <p>হালুয়াঘাট রোড, ইসলামী ব্যাংকের বিপরীত পার্শ্বে, ফুলপুর, ময়মনসিংহ</p>
                    <p>মোবাইল: ০১৯৭০-৫১৭৫৬৬ · ০১৭২৫-৭৬৬০৯২</p>
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="rc-t rc-title">
              <tbody>
                <tr>
                  <td>পেমেন্ট রসিদ<small>শিক্ষার্থী ফি জমার প্রমাণপত্র</small></td>
                </tr>
              </tbody>
            </table>

            <table className="rc-t rc-info">
              <tbody>
                <tr>
                  <th>রসিদ নম্বর</th><td className="rc-b">{payment.receipt_no || "—"}</td>
                  <th>জমার তারিখ</th><td>{formatDateBangla(payment.payment_date)} <small>({dayName})</small></td>
                </tr>
                <tr>
                  <th>পেমেন্ট আইডি</th><td>{toBanglaDigits(payment.id)}</td>
                  <th>পেমেন্টের মাধ্যম</th><td>{paymentMethod}</td>
                </tr>
              </tbody>
            </table>

            <table className="rc-t rc-student">
              <tbody>
                <tr><th colSpan={4} className="rc-sec">শিক্ষার্থীর পরিচিতি</th></tr>
                <tr><th>নাম</th><td colSpan={3} className="rc-name">{student.name || "—"}</td></tr>
                <tr>
                  <th>শিক্ষার্থী আইডি</th><td>{student.student_id || "—"}</td>
                  <th>শ্রেণি</th><td>{student.class_name || "—"}{student.section ? " · " + student.section : ""}</td>
                </tr>
                <tr>
                  <th>রোল নম্বর</th><td>{student.roll || "—"}</td>
                  <th>অভিভাবক</th><td>{student.guardian_name || "—"}</td>
                </tr>
                <tr>
                  <th>অভিভাবকের মোবাইল</th><td>{student.guardian_phone || "—"}</td>
                  <th>ঠিকানা</th><td>{student.address || "—"}</td>
                </tr>
              </tbody>
            </table>

            <div className="rc-fill">
              <table className="rc-t rc-fee">
                <thead>
                  <tr><th colSpan={4} className="rc-sec">ফি ও পেমেন্টের বিবরণ</th></tr>
                  <tr><th className="rc-c" style={{ width: "9%" }}>ক্রম</th><th>বিবরণ</th><th style={{ width: "27%" }}>মাস / মাধ্যম</th><th className="rc-r" style={{ width: "22%" }}>টাকা (৳)</th></tr>
                </thead>
                <tbody>
                  <tr><td className="rc-c">১</td><td>মাসিক বেতন</td><td>{monthLabel}</td><td className="rc-r">{toBanglaDigits(monthlyFee)}</td></tr>
                  <tr><td className="rc-c">২</td><td>বিশেষ ছাড়</td><td>প্রযোজ্য ছাড়</td><td className="rc-r">− {toBanglaDigits(discount)}</td></tr>
                  <tr className="rc-b"><td className="rc-c">৩</td><td colSpan={2}>ছাড়ের পর মাসিক প্রাপ্য</td><td className="rc-r">{toBanglaDigits(netFee)}</td></tr>
                  <tr className="rc-paid"><td className="rc-c">৪</td><td>এই রসিদে জমা</td><td>{paymentMethod}</td><td className="rc-r">{toBanglaDigits(payment.amount)}</td></tr>
                  <tr><td className="rc-c">৫</td><td colSpan={2}>এই মাসে মোট জমা</td><td className="rc-r">{toBanglaDigits(monthPaidTotal)}</td></tr>
                  <tr className="rc-b"><td className="rc-c">৬</td><td colSpan={2}>এই মাসের অবশিষ্ট (বকেয়া)</td><td className="rc-r">{toBanglaDigits(monthDue)}</td></tr>
                  {payment.note && <tr><td className="rc-c">৭</td><td colSpan={3}>মন্তব্য: {payment.note}</td></tr>}
                </tbody>
              </table>
            </div>

            <table className="rc-t rc-words">
              <tbody>
                <tr><th>কথায়</th><td className="rc-b">{amountWords} টাকা মাত্র</td></tr>
                <tr><th>গ্রহণকারী</th><td>{preparedBy || "—"}</td></tr>
              </tbody>
            </table>

            <table className="rc-t rc-sign">
              <tbody>
                <tr><td /><td /><td /></tr>
                <tr>
                  <th>শিক্ষার্থী / অভিভাবকের স্বাক্ষর</th>
                  <th>{preparedBy ? preparedBy + " (গ্রহণকারী)" : "গ্রহণকারীর স্বাক্ষর"}</th>
                  <th>অফিস কর্তৃপক্ষ / সিল</th>
                </tr>
              </tbody>
            </table>

            <div className="rc-foot">রসিদটি সংরক্ষণ করুন · যেকোনো তথ্য যাচাইয়ের জন্য রসিদ নম্বরসহ মাদ্রাসা অফিসে যোগাযোগ করুন।</div>
          </div>
        </article>
      </div>

      <style jsx>{`
        .receipt-screen-wrap{width:148mm;margin:0 auto 28px;transform-origin:top center}
        .receipt-a5{width:148mm;height:210mm;box-sizing:border-box;background:#fff;color:#000;padding:5mm;font-family:"Kalpurush","Noto Sans Bengali","Inter",sans-serif;font-size:9.5pt;line-height:1.35}
        .rc-box{height:100%;box-sizing:border-box;border:1.5px solid #000;display:flex;flex-direction:column}
        .rc-t{width:100%;border-collapse:collapse;table-layout:fixed;flex:none}
        .rc-t th,.rc-t td{border:1px solid #000;padding:1.6mm 2mm;text-align:left;vertical-align:middle;word-break:break-word;color:#000;background:#fff}
        .rc-t th{font-weight:700;font-size:8.5pt}
        .rc-box>.rc-t:first-child th,.rc-box>.rc-t:first-child td{border-top:0}
        .rc-t tr>*:first-child{border-left:0}
        .rc-t tr>*:last-child{border-right:0}
        .rc-head td{border-top:0;border-bottom:1.5px solid #000}
        .rc-logo{width:19mm;text-align:center!important;padding:2mm!important}
        .rc-logo svg{width:13mm;height:13mm}
        .rc-school{text-align:center!important}
        .rc-en{font:700 7pt Inter,sans-serif;letter-spacing:1px}
        .rc-school h1{font-size:16pt;font-weight:800;margin:.5mm 0;line-height:1.3}
        .rc-school p{font-size:7.8pt;margin:0;line-height:1.4}
        .rc-title td{text-align:center!important;font-size:15pt;font-weight:800;padding:2mm!important;border-bottom:1.5px solid #000}
        .rc-title small{display:block;font-size:7.5pt;font-weight:400}
        .rc-info th{width:20%;font-size:8pt}
        .rc-info td{font-size:8.8pt}
        .rc-info small{font-size:7pt}
        .rc-student th{width:21%;font-size:8pt}
        .rc-student td{font-size:8.8pt}
        .rc-name{font-size:11pt!important;font-weight:800}
        .rc-sec{text-align:center!important;font-size:9pt!important;letter-spacing:.3px;border-left:0!important;border-right:0!important;border-top:1.5px solid #000!important;border-bottom:1.5px solid #000!important}
        .rc-fill{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
        .rc-fee{flex:1 1 auto;height:100%}
        .rc-fee thead th{font-size:8.5pt}
        .rc-fee td{font-size:9.5pt}
        .rc-c{text-align:center!important}
        .rc-r{text-align:right!important;font-variant-numeric:tabular-nums;white-space:nowrap}
        .rc-b td,.rc-b{font-weight:800}
        .rc-paid td{font-weight:800;font-size:10.5pt!important;border-top:1.5px solid #000;border-bottom:1.5px solid #000}
        .rc-words th{width:21%;font-size:8.5pt}
        .rc-words td{font-size:9.5pt}
        .rc-sign td{height:15mm;border-bottom:0}
        .rc-sign th{text-align:center!important;font-size:7.8pt;border-bottom:0;border-top:1px solid #000}
        .rc-sign tr:first-child td{border-top:1.5px solid #000}
        .rc-foot{border-top:1.5px solid #000;text-align:center;font-size:6.8pt;padding:1.6mm 2mm;flex:none}
        @media screen{.receipt-a5{box-shadow:0 10px 30px rgba(15,23,42,.18);border:1px solid #cbd5e1}.receipt-screen-wrap{background:transparent}}
        @media print{
          @page{size:A5 portrait;margin:0}
          html,body{width:148mm!important;height:210mm!important;margin:0!important;padding:0!important;background:#fff!important}
          .receipt-screen-wrap{width:148mm!important;height:210mm!important;margin:0!important;zoom:1!important;overflow:hidden!important;break-after:avoid!important;page-break-after:avoid!important}
          .receipt-a5{width:148mm!important;height:210mm!important;margin:0!important;box-shadow:none!important;border:0!important;overflow:hidden!important;break-inside:avoid!important}
          .no-print{display:none!important}
        }
      `}</style>
    </>
  );
}
