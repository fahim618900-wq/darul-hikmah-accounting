import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ReceiptPage from "./receipt-page";
import { admissionPeriod, netMonthlyFee } from "@/lib/financial";

export default async function ReceiptMainPage({
  searchParams,
}: {
  searchParams: { id?: string; print?: string };
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!searchParams.id) redirect("/dashboard/fees");

  const { data: payment } = await supabase
    .from("fee_payments")
    .select("*")
    .eq("id", searchParams.id)
    .single();
  if (!payment) redirect("/dashboard/fees");

  const { data: receiptRows } = payment.receipt_no
    ? await supabase.from("fee_payments").select("*")
        .eq("student_id", payment.student_id)
        .eq("receipt_no", payment.receipt_no)
        .or("is_deleted.eq.false,is_deleted.is.null")
        .is("deleted_at", null)
        .order("year", { ascending: true }).order("month", { ascending: true }).order("id", { ascending: true })
    : { data: [payment] };
  const receiptPayments = receiptRows?.length ? receiptRows : [payment];

  const [{ data: student }, { data: profile }, { data: allPayments, error: paymentsError }] = await Promise.all([
    supabase.from("students").select("*").eq("id", payment.student_id).single(),
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("fee_payments").select("amount, month, year")
      .eq("student_id", payment.student_id)
      .or("is_deleted.eq.false,is_deleted.is.null")
      .is("deleted_at", null),
  ]);

  if (!student) redirect("/dashboard/fees");
  const payments = allPayments || [];
  const index = (year: number, month: number) => year * 12 + month - 1;
  const paidByMonth = new Map<number, number>();
  for (const item of payments) {
    const key = index(item.year, item.month);
    paidByMonth.set(key, (paidByMonth.get(key) || 0) + Number(item.amount || 0));
  }
  const monthPaidTotal = paidByMonth.get(index(payment.year, payment.month)) || 0;

  // মোট বকেয়া: ভর্তির মাস থেকে চলতি মাস (বাংলাদেশ সময়) পর্যন্ত, প্রতি মাস আলাদা করে
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  const to = index(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  const admission = admissionPeriod(student.admission_date);
  let totalDue: number | null = null;
  if (admission && !paymentsError) {
    const netFee = netMonthlyFee(student);
    totalDue = 0;
    for (let i = index(admission.year, admission.month); i <= to; i++) {
      totalDue += Math.max(0, netFee - (paidByMonth.get(i) || 0));
    }
  }
  const toPeriod = (i: number) => ({ year: Math.floor(i / 12), month: (i % 12) + 1 });

  return (
    <ReceiptPage
      payment={payment}
      receiptPayments={receiptPayments}
      student={student}
      userName={profile?.full_name || user.email || ""}
      monthPaidTotal={monthPaidTotal}
      monthTotals={Array.from(paidByMonth.entries()).map(([key, amount]) => ({ year: Math.floor(key / 12), month: (key % 12) + 1, amount }))}
      totalDue={totalDue}
      dueFrom={admission}
      dueTo={toPeriod(to)}
      autoPrint={searchParams.print === "1"}
    />
  );
}
