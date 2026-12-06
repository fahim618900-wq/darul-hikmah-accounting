import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ReceiptPage from "./receipt-page";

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

  const [{ data: student }, { data: profile }, { data: monthPayments }] = await Promise.all([
    supabase.from("students").select("*").eq("id", payment.student_id).single(),
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("fee_payments").select("amount")
      .eq("student_id", payment.student_id)
      .eq("month", payment.month)
      .eq("year", payment.year)
      .or("is_deleted.eq.false,is_deleted.is.null")
      .is("deleted_at", null),
  ]);

  if (!student) redirect("/dashboard/fees");
  const monthPaidTotal = (monthPayments || []).reduce(
    (sum, item) => sum + Number(item.amount || 0), 0
  );

  return (
    <ReceiptPage
      payment={payment}
      student={student}
      userName={profile?.full_name || user.email || ""}
      monthPaidTotal={monthPaidTotal}
      autoPrint={searchParams.print === "1"}
    />
  );
}
