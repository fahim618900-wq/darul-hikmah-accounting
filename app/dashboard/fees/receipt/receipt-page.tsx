"use client";

import { useEffect, useRef, useState } from "react";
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
  receiptPayments,
  student,
  userName,
  monthTotals,
  monthPaidTotal,
  totalDue,
  dueFrom,
  dueTo,
  autoPrint = false,
}: {
  payment: Payment;
  receiptPayments: Payment[];
  student: Student;
  monthTotals: { month: number; year: number; amount: number }[];
  userName: string;
  monthPaidTotal: number;
  totalDue: number | null;
  dueFrom: { month: number; year: number } | null;
  dueTo: { month: number; year: number };
  autoPrint?: boolean;
}) {
  const [preparedBy, setPreparedBy] = useState(userName);
  const [zoom, setZoom] = useState(1);
  const contentRef = useRef<HTMLDivElement>(null);

  // লেখা বেশি হলে একটু ছোট করে A5-এর ভেতরেই রাখি
  useEffect(() => {
    const shrink = () => {
      const el = contentRef.current;
      if (!el) return;
      let k = 1;
      el.style.setProperty("--k", "1");
      while (el.scrollHeight > el.clientHeight + 1 && k > 0.6) {
        k -= 0.02;
        el.style.setProperty("--k", k.toFixed(2));
      }
    };
    shrink();
    document.fonts?.ready.then(shrink);
    window.addEventListener("beforeprint", shrink);
    return () => window.removeEventListener("beforeprint", shrink);
  });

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
  const receiptTotal = receiptPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const receiptNotes = Array.from(new Set(receiptPayments.map((item) => item.note).filter(Boolean)));
  const monthlyFee = Number(student.monthly_fee || 0);
  const discount = Number(student.discount || 0);
  const netFee = Math.max(0, monthlyFee - discount);
  const monthDue = Math.max(0, netFee - Number(monthPaidTotal || 0));
  const period = (p: { month: number; year: number }) => `${MONTHS[p.month - 1]} ${toBanglaDigits(p.year)}`;
  const dueRange = !dueFrom
    ? "ভর্তির তারিখ দেওয়া নেই"
    : dueFrom.month === dueTo.month && dueFrom.year === dueTo.year
      ? `মাস: ${period(dueTo)}`
      : `${period(dueFrom)} থেকে ${period(dueTo)} পর্যন্ত`;
  const amountWords = numberToBanglaWords(receiptTotal);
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

      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;600;800&display=swap" />
      <div className="receipt-screen-wrap" style={{ zoom }}>
        <article className="dr-sheet">
          <div className="dr-frame"><div className="dr-inner">
            <i className="dr-corner dr-c1" /><i className="dr-corner dr-c2" /><i className="dr-corner dr-c3" /><i className="dr-corner dr-c4" />
            <img className="dr-wm" src="/receipt/watermark.png" alt="" />
            <div className="dr-content" ref={contentRef}>
              <div className="dr-head">
                <img className="dr-logo" src="/receipt/logo.png" alt="" />
                <div className="dr-ht">
                  <div className="dr-en">DARUL HIKMAH MODEL MADRASA</div>
                  <div className="dr-bn">দারুল হিকমাহ মডেল মাদ্রাসা</div>
                  <div className="dr-addr">হালুয়াঘাট রোড, ইসলামী ব্যাংকের বিপরীত পার্শ্বে, ফুলপুর, ময়মনসিংহ<br />মোবাইল: ০১৯৭০-৫১৭৫৬৬ · ০১৭২৫-৭৬৬০৯২</div>
                </div>
                <div className="dr-logo" />
              </div>

              <div className="dr-ribbon">
                <div className="dr-title">পেমেন্ট রসিদ<small>শিক্ষার্থী ফি জমার প্রমাণপত্র</small></div>
                <div className="dr-meta">রসিদ নং <b>{payment.receipt_no || "—"}</b><br />তারিখ: {formatDateBangla(payment.payment_date)} ({dayName})</div>
              </div>
              <div className="dr-edge" />

              <div className="dr-card">
                <div className="dr-tab">শিক্ষার্থীর পরিচিতি</div>
                <div className="dr-grid">
                  <div className="dr-f dr-w2"><small>নাম</small><b>{student.name || "—"}</b></div>
                  <div className="dr-f"><small>শিক্ষার্থী আইডি</small><b>{student.student_id || "—"}</b></div>
                  <div className="dr-f"><small>শ্রেণি</small><b>{student.class_name || "—"}{student.section ? " · " + student.section : ""}</b></div>
                  <div className="dr-f"><small>রোল নম্বর</small><b>{student.roll || "—"}</b></div>
                  <div className="dr-f"><small>ঠিকানা</small><b>{student.address || "—"}</b></div>
                  <div className="dr-f"><small>অভিভাবক</small><b>{student.guardian_name || "—"}</b></div>
                  <div className="dr-f dr-w2"><small>অভিভাবকের মোবাইল</small><b>{student.guardian_phone || "—"}</b></div>
                </div>
              </div>

              <div className="dr-sum">
                <div className="dr-tab">ফি ও পেমেন্টের বিবরণ</div>
                <div className="dr-cell"><small>এই রসিদে মোট জমা</small><div className="dr-big"><span>৳</span>{toBanglaDigits(receiptTotal)}</div></div>
                <div className="dr-cell"><small>পেমেন্টের মাধ্যম</small><span className="dr-pill">{paymentMethod}</span><small>রসিদ নম্বর:<br /><b>{payment.receipt_no || "—"}</b></small></div>
                <div className="dr-cell dr-blk">
                  <small>মোট অবশিষ্ট (বকেয়া)</small>
                  <div className="dr-mid">{totalDue === null ? "—" : "৳ " + toBanglaDigits(totalDue)}</div>
                  <small className="dr-range">{dueRange}</small>
                </div>
              </div>

              <table className="dr-table">
                <thead><tr><th>মাস</th><th>মাসিক<br />বেতন</th><th>বিশেষ<br />ছাড়</th><th>ছাড়ের পর<br />প্রাপ্য</th><th>এই রসিদে<br />জমা</th><th>মাসে মোট<br />জমা</th><th>অবশিষ্ট<br />(বকেয়া)</th></tr></thead>
                <tbody>
                  {receiptPayments.map((item) => {
                    const paidForMonth = monthTotals.find((entry) => entry.month === item.month && entry.year === item.year)?.amount ?? Number(item.amount);
                    const dueForMonth = Math.max(0, netFee - paidForMonth);
                    return (
                      <tr key={item.id}>
                        <td>{period({ month: item.month, year: item.year })}</td>
                        <td>{toBanglaDigits(monthlyFee)}</td>
                        <td>{discount ? "− " : ""}{toBanglaDigits(discount)}</td>
                        <td>{toBanglaDigits(netFee)}</td>
                        <td className="dr-hl">{toBanglaDigits(item.amount)}</td>
                        <td>{toBanglaDigits(paidForMonth)}</td>
                        <td>{toBanglaDigits(dueForMonth)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {receiptNotes.length > 0 && <div className="dr-note">মন্তব্য: {receiptNotes.join(" · ")}</div>}

              <div className="dr-spacer" />

              <div className="dr-words-row">
                <div className="dr-words"><small>কথায়</small><b>{amountWords}</b></div>
              </div>
              <div className="dr-sign">
                <div>শিক্ষার্থী / অভিভাবকের স্বাক্ষর</div>
                <div>গ্রহণকারী<br /><span>{preparedBy || "—"}</span></div>
                <div>অফিস কর্তৃপক্ষ / সিল</div>
              </div>
              <div className="dr-foot">রসিদটি সংরক্ষণ করুন · যেকোনো তথ্য যাচাইয়ের জন্য রসিদ নম্বরসহ মাদ্রাসা অফিসে যোগাযোগ করুন।</div>
            </div>
          </div></div>
        </article>
      </div>

      <style dangerouslySetInnerHTML={{ __html: RECEIPT_CSS }} />
    </>
  );
}

const RECEIPT_CSS = `
.receipt-screen-wrap{width:148mm;margin:0 auto 28px}
.dr-sheet,.dr-sheet *{box-sizing:border-box;margin:0;padding:0}
.dr-sheet{width:148mm;height:210mm;overflow:hidden;background:#fff;color:#000;padding:4.5mm;font-family:"Kalpurush","Noto Serif Bengali","SolaimanLipi",serif;line-height:normal;-webkit-print-color-adjust:exact;print-color-adjust:exact;box-shadow:0 10px 30px rgba(15,23,42,.18)}
.dr-frame{height:100%;border:.7mm solid #000;padding:1.6mm}
.dr-inner{height:100%;border:.25mm solid #000;padding:3mm 4mm 2.4mm;position:relative;overflow:hidden}
.dr-corner{position:absolute;width:3.2mm;height:3.2mm;background:#000;z-index:3}
.dr-c1{top:-.2mm;left:-.2mm}.dr-c2{top:-.2mm;right:-.2mm}.dr-c3{bottom:-.2mm;left:-.2mm}.dr-c4{bottom:-.2mm;right:-.2mm}
.dr-sheet .dr-wm{position:absolute;left:50%;top:53%;width:112mm;height:112mm;max-width:none;object-fit:contain;transform:translate(-50%,-50%);opacity:.07;pointer-events:none}
.dr-content{position:relative;z-index:1;display:flex;flex-direction:column;width:calc(100% / var(--k,1));height:calc(100% / var(--k,1));transform:scale(var(--k,1));transform-origin:0 0}
.dr-content>*{flex-shrink:0}
.dr-content>.dr-spacer{flex:1 1 0;min-height:0}
.dr-head{display:flex;align-items:center;gap:3.5mm;padding-bottom:1.8mm}
.dr-sheet .dr-logo{width:22mm;height:22mm;flex:none;object-fit:contain}
.dr-ht{flex:1;text-align:center}
.dr-en{font-family:Georgia,"Times New Roman",serif;font-size:7.4pt;letter-spacing:1.8px;font-weight:700}
.dr-sheet .dr-bn{font-size:18pt;font-weight:800;line-height:1.25;margin:.3mm 0 .6mm}
.dr-addr{font-size:7.6pt;line-height:1.4}
.dr-sheet .dr-ribbon{background:#000;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:1.6mm 3.5mm;margin:0 -4mm}
.dr-title{font-size:13.5pt;font-weight:800;line-height:1.2}
.dr-title small{display:block;font-size:7.4pt;font-weight:400}
.dr-meta{text-align:right;font-size:7.8pt;line-height:1.45}
.dr-meta b{font-family:Georgia,serif;font-size:9.6pt;letter-spacing:.4px}
.dr-sheet .dr-edge{height:1mm;margin:.8mm -4mm 0;border-top:.3mm solid #000;border-bottom:.3mm solid #000}
.dr-sheet .dr-card{border:.35mm solid #000;border-radius:2.5mm;position:relative;padding:4.2mm 3mm 1.8mm;margin-top:4mm}
.dr-sheet .dr-tab{position:absolute;top:-2.6mm;left:4mm;background:#fff;color:#000;border:.35mm solid #000;border-radius:3mm;padding:.2mm 3.5mm;font-size:8.6pt;font-weight:800}
.dr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1.8mm 3mm}
.dr-f small{display:block;font-size:7pt}
.dr-f b{font-size:9.4pt;font-weight:800;word-break:break-word}
.dr-w2{grid-column:span 2}
.dr-sheet .dr-sum{display:grid;grid-template-columns:1.25fr 1fr 1fr;margin-top:4.4mm;border:.5mm solid #000;position:relative}
.dr-sheet .dr-cell{padding:3.6mm 2.5mm 1.8mm;text-align:center;border-right:.3mm solid #000;display:flex;flex-direction:column;justify-content:center;min-width:0}
.dr-sheet .dr-cell:last-child{border-right:0}
.dr-cell small{font-size:7.6pt;display:block}
.dr-big{font-size:22pt;font-weight:800;line-height:1.1}
.dr-sheet .dr-big span{font-size:12pt;margin-right:.6mm}
.dr-mid{font-size:13pt;font-weight:800}
.dr-blk{background:#000;color:#fff}
.dr-sheet .dr-pill{align-self:center;margin:.6mm 0 1mm;border:.3mm solid #000;border-radius:4mm;padding:.1mm 3.5mm;font-size:9pt;font-weight:800}
.dr-sheet .dr-range{margin-top:1mm;padding-top:.8mm;border-top:.25mm dashed #fff;line-height:1.35}
.dr-sheet .dr-table{width:100%;border-collapse:collapse;font-size:8.6pt;margin-top:4.4mm}
.dr-sheet .dr-table th,.dr-sheet .dr-table td{border:.3mm solid #000;padding:1.1mm 1.2mm;text-align:right}
.dr-sheet .dr-table th{background:#000;color:#fff;font-size:7.6pt;font-weight:800;text-align:center;line-height:1.25}
.dr-sheet .dr-table td:first-child{text-align:left;font-weight:800}
.dr-sheet .dr-table td.dr-hl{background:#ececec;font-weight:800}
.dr-sheet .dr-note{font-size:8pt;margin-top:1.6mm;word-break:break-word}
.dr-words-row{display:flex;align-items:center;gap:4mm;margin-top:2.4mm}
.dr-sheet .dr-words{flex:1;border-left:1.2mm solid #000;padding:.6mm 3mm;font-size:9.2pt;background:#f1f1f1}
.dr-words small{font-size:7.2pt;display:block}
.dr-sheet .dr-sign{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;margin-top:6mm;text-align:center;font-size:7.6pt}
.dr-sheet .dr-sign>div{border-top:.3mm solid #000;padding-top:1mm;line-height:1.35}
.dr-sign span{font-size:7pt;word-break:break-all}
.dr-sheet .dr-foot{margin-top:1.8mm;padding-top:1.2mm;border-top:.3mm dashed #000;text-align:center;font-size:7.4pt;line-height:1.4}
@media print{
  @page{size:A5 portrait;margin:0}
  html,body{width:148mm!important;height:210mm!important;margin:0!important;padding:0!important;background:#fff!important;overflow:hidden!important}
  .min-h-screen{min-height:0!important;background:#fff!important}
  .pb-24{padding-bottom:0!important}
  .receipt-screen-wrap{margin:0!important;zoom:1!important;break-after:avoid!important}
  .dr-sheet{box-shadow:none;break-inside:avoid}
}
`;
