import type { SupabaseClient } from "@supabase/supabase-js";

export type FinancialTransaction = {
  id: number;
  source: "direct-income" | "fee-collection" | "expense";
  type: "income" | "expense";
  date: string;
  category: string | null;
  amount: number;
  ref_no: string | null;
  description: string | null;
  payment_method?: string | null;
  student_id?: number | null;
  student_name?: string | null;
};

export type FinancialTotals = {
  directIncome: number;
  feeIncome: number;
  totalIncome: number;
  totalExpense: number;
  balance: number;
};

type QueryResult<T> = { data: T[] | null; error: { message: string } | null };
type PagedQuery<T> = {
  range(from: number, to: number): PromiseLike<QueryResult<T>>;
};

/**
 * Fetch every page instead of silently truncating financial records.
 * `makeQuery(from, to)` returns a builder that still needs `.range(from, to)`.
 */
async function fetchAllRows<T>(
  makeQuery: (from: number, to: number) => PagedQuery<T>
): Promise<T[]> {
  const all: T[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const builder = makeQuery(from, from + pageSize - 1);
    const { data, error } = await builder.range(from, from + pageSize - 1);
    if (error) throw new Error(`Financial data query failed: ${error.message}`);
    const page = data ?? [];
    all.push(...page);
    if (page.length < pageSize) return all;
  }
}

function relationOne(value: any): any {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

/** One canonical source for all non-deleted financial records. */
export async function getFinancialData(supabase: SupabaseClient) {
  const [incomeRows, expenseRows, feeRows] = await Promise.all([
    fetchAllRows<any>((_from, _to) =>
      (supabase as any)
        .from("incomes")
        .select(
          "id, amount, entry_date, category_id, student_id, payment_method, receipt_no, description, is_deleted, income_categories(name)"
        )
        .or("is_deleted.eq.false,is_deleted.is.null")
        .is("deleted_at", null)
        .order("entry_date", { ascending: false })
        .order("id", { ascending: true })
    ),
    fetchAllRows<any>((_from, _to) =>
      (supabase as any)
        .from("expenses")
        .select(
          "id, amount, entry_date, category_id, payment_method, voucher_no, description, is_deleted, expense_categories(name)"
        )
        .or("is_deleted.eq.false,is_deleted.is.null")
        .is("deleted_at", null)
        .order("entry_date", { ascending: false })
    ),
    fetchAllRows<any>((_from, _to) =>
      (supabase as any)
        .from("fee_payments")
        .select(
          "id, student_id, month, year, amount, payment_date, payment_method, receipt_no, note, is_deleted, students(name, class_name, roll)"
        )
        .or("is_deleted.eq.false,is_deleted.is.null")
        .is("deleted_at", null)
        .order("payment_date", { ascending: false })
        .order("id", { ascending: true })
    ),
  ]);

  const incomes = incomeRows.map((row: any) => ({
    ...row,
    income_categories: relationOne(row.income_categories),
  }));
  const expenses = expenseRows.map((row: any) => ({
    ...row,
    expense_categories: relationOne(row.expense_categories),
  }));
  const feePayments = feeRows.map((row: any) => ({
    ...row,
    students: relationOne(row.students),
  }));

  const transactions: FinancialTransaction[] = [
    ...incomes.map((row: any) => ({
      id: Number(row.id),
      source: "direct-income" as const,
      type: "income" as const,
      date: toDateKey(row.entry_date),
      category: row.income_categories?.name ?? "অন্যান্য",
      amount: Number(row.amount) || 0,
      ref_no: row.receipt_no ?? null,
      description: row.description ?? null,
      payment_method: row.payment_method ?? null,
      student_id: row.student_id ?? null,
    })),
    ...feePayments.map((row: any) => ({
      id: Number(row.id),
      source: "fee-collection" as const,
      type: "income" as const,
      date: toDateKey(row.payment_date),
      category: "শিক্ষার্থীদের বেতন/ফি",
      amount: Number(row.amount) || 0,
      ref_no: row.receipt_no ?? null,
      description:
        row.note ||
        (row.students?.name
          ? `শিক্ষার্থী: ${row.students.name}`
          : "শিক্ষার্থীর ফি আদায়"),
      payment_method: row.payment_method ?? null,
      student_id: row.student_id ?? null,
      student_name: row.students?.name ?? null,
    })),
    ...expenses.map((row: any) => ({
      id: Number(row.id),
      source: "expense" as const,
      type: "expense" as const,
      date: toDateKey(row.entry_date),
      category: row.expense_categories?.name ?? "অন্যান্য",
      amount: Number(row.amount) || 0,
      ref_no: row.voucher_no ?? null,
      description: row.description ?? null,
      payment_method: row.payment_method ?? null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  return { incomes, expenses, feePayments, transactions };
}

/** Fee-payment queries shared by fee pages; exclude soft-deleted rows. */
export async function getFeePaymentsForMonth(
  supabase: SupabaseClient,
  month: number,
  year: number
) {
  return fetchAllRows<any>((_from, _to) =>
    (supabase as any)
      .from("fee_payments")
      .select("*")
      .eq("month", month)
      .eq("year", year)
      .or("is_deleted.eq.false,is_deleted.is.null")
      .is("deleted_at", null)
      .order("payment_date", { ascending: false })
  );
}

export async function getFeePaymentsForDateRange(
  supabase: SupabaseClient,
  fromDate: string,
  toDate: string
) {
  return fetchAllRows<any>((_from, _to) =>
    (supabase as any)
      .from("fee_payments")
      .select("*")
      .gte("payment_date", fromDate)
      .lte("payment_date", toDate)
      .or("is_deleted.eq.false,is_deleted.is.null")
      .is("deleted_at", null)
      .order("payment_date", { ascending: false })
  );
}

/** Fetch payments allocated to fee-months inside an inclusive month/year period. */
export async function getFeePaymentsForFeeMonthRange(
  supabase: SupabaseClient,
  firstMonth: number,
  firstYear: number,
  lastMonth: number,
  lastYear: number
) {
  const firstPeriod = firstYear * 12 + firstMonth;
  const lastPeriod = lastYear * 12 + lastMonth;
  if (firstPeriod > lastPeriod) return [];
  const rows = await fetchAllRows<any>((_from, _to) =>
    (supabase as any)
      .from("fee_payments")
      .select("*")
      .gte("year", firstYear)
      .lte("year", lastYear)
      .or("is_deleted.eq.false,is_deleted.is.null")
      .is("deleted_at", null)
      .order("year", { ascending: true })
      .order("month", { ascending: true })
      .order("payment_date", { ascending: false })
      .order("id", { ascending: true })
  );
  return rows.filter((row) => {
    const period = Number(row.year) * 12 + Number(row.month);
    return period >= firstPeriod && period <= lastPeriod;
  });
}

/** Build local calendar dates without UTC conversion. */
export function todayDateKey(): string {
  return toDateKey(new Date());
}

export function lastDayOfMonth(year: number, month: number): string {
  const last = new Date(year, month, 0);
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(last.getDate()).padStart(2, "0")}`;
}

/** Date-only comparison: never parse YYYY-MM-DD as UTC. */
export function toDateKey(
  value: string | Date | null | undefined
): string {
  if (!value) return "";
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return toDateKey(parsed);
}

export function isDateInRange(
  value: string | Date | null | undefined,
  fromDate: string,
  toDate: string
): boolean {
  const key = toDateKey(value);
  return Boolean(
    key &&
      (!fromDate || key >= toDateKey(fromDate)) &&
      (!toDate || key <= toDateKey(toDate))
  );
}

export function isDateInMonth(
  value: string | Date | null | undefined,
  month: number,
  year: number
): boolean {
  const key = toDateKey(value);
  return (
    key.length >= 10 &&
    Number(key.slice(5, 7)) === month &&
    Number(key.slice(0, 4)) === year
  );
}

/** Fee-period allocation is distinct from the cash date used for income reports. */
export function isFeePaymentForMonth(
  payment: { month: number | string; year: number | string },
  month: number,
  year: number
): boolean {
  return Number(payment.month) === month && Number(payment.year) === year;
}

export function isFeePaymentForPeriodRange(
  payment: { month: number | string; year: number | string },
  fromDate: string,
  toDate: string
): boolean {
  if (!fromDate || !toDate || fromDate > toDate) return false;
  const start =
    Number(fromDate.slice(0, 4)) * 12 + Number(fromDate.slice(5, 7));
  const end = Number(toDate.slice(0, 4)) * 12 + Number(toDate.slice(5, 7));
  const period = Number(payment.year) * 12 + Number(payment.month);
  return period >= start && period <= end;
}

export function sumAmounts<
  T extends { amount: number | string | null | undefined }
>(rows: T[]): number {
  return rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

/** Single financial rule: direct income + paid fee collections − expenses. */
export function calculateFinancialTotals(
  transactions: FinancialTransaction[],
  fromDate = "",
  toDate = ""
): FinancialTotals {
  const rows = transactions.filter((row) =>
    isDateInRange(row.date, fromDate, toDate)
  );
  const directIncome = sumAmounts(
    rows.filter((row) => row.source === "direct-income")
  );
  const feeIncome = sumAmounts(
    rows.filter((row) => row.source === "fee-collection")
  );
  const totalIncome = directIncome + feeIncome;
  const totalExpense = sumAmounts(
    rows.filter((row) => row.type === "expense")
  );
  return {
    directIncome,
    feeIncome,
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
  };
}

/* ------------------------------------------------------------------ *
 * Student fee (payable / paid / due) calculation — single source of truth
 *
 * Rules:
 *  1. A student's monthly fee starts in the month of `admission_date`.
 *  2. No payable and no due is ever produced for a month before admission.
 *  3. Due is calculated month by month: max(0, payable − paid) for that
 *     month. An advance/extra payment in one month never hides the due
 *     of another month, so month-wise and student-wise totals always match.
 *  4. Paid is the real money received for the fee-month (soft-deleted
 *     payments are excluded by the queries), so cash reports stay true.
 *  5. A student with no (or invalid) admission_date is treated exactly as
 *     before — charged for every month — so old records do not change.
 * ------------------------------------------------------------------ */

export type FeePeriod = { month: number; year: number };

export type FeeStudentLike = {
  id: number;
  monthly_fee?: number | string | null;
  discount?: number | string | null;
  admission_date?: string | null;
};

export type FeeMonthRow = {
  month: number;
  year: number;
  payable: number;
  paid: number;
  due: number;
};

export type FeeSummary = {
  months: FeeMonthRow[];
  payable: number;
  paid: number;
  due: number;
  status: "paid" | "unpaid" | "partial";
  /** false when the student is admitted after the last month of the period */
  enrolledInPeriod: boolean;
};

export function periodIndex(year: number | string, month: number | string): number {
  return Number(year) * 12 + Number(month);
}

/** Admission month/year from a YYYY-MM-DD string, or null when unknown. */
export function admissionPeriod(
  admissionDate: string | Date | null | undefined
): FeePeriod | null {
  const key = toDateKey(admissionDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  if (!year || month < 1 || month > 12) return null;
  return { month, year };
}

/** True when the fee-month is earlier than the student's admission month. */
export function isBeforeAdmission(
  student: { admission_date?: string | null },
  month: number,
  year: number
): boolean {
  const adm = admissionPeriod(student.admission_date);
  if (!adm) return false;
  return periodIndex(year, month) < periodIndex(adm.year, adm.month);
}

export function netMonthlyFee(student: FeeStudentLike): number {
  return Math.max(
    0,
    Number(student.monthly_fee || 0) - Number(student.discount || 0)
  );
}

/** Payable for one fee-month: 0 before admission, otherwise the net fee. */
export function payableForMonth(
  student: FeeStudentLike,
  month: number,
  year: number
): number {
  return isBeforeAdmission(student, month, year) ? 0 : netMonthlyFee(student);
}

/** Every fee-month touched by an inclusive date range (YYYY-MM-DD strings). */
export function feePeriodsInRange(fromDate: string, toDate: string): FeePeriod[] {
  const from = toDateKey(fromDate);
  const to = toDateKey(toDate);
  if (!from || !to || from > to) return [];
  const first = periodIndex(from.slice(0, 4), from.slice(5, 7));
  const last = periodIndex(to.slice(0, 4), to.slice(5, 7));
  const periods: FeePeriod[] = [];
  for (let p = first; p <= last; p++) {
    const zeroBased = p - 1;
    periods.push({ year: Math.floor(zeroBased / 12), month: (zeroBased % 12) + 1 });
  }
  return periods;
}

/** student_id + fee-month → total paid. Build once, reuse for every student. */
export function buildPaymentIndex(
  payments: {
    student_id: number | string;
    month: number | string;
    year: number | string;
    amount: number | string | null | undefined;
  }[]
): Map<string, number> {
  const index = new Map<string, number>();
  for (const p of payments) {
    const key = `${Number(p.student_id)}-${Number(p.year)}-${Number(p.month)}`;
    index.set(key, (index.get(key) || 0) + (Number(p.amount) || 0));
  }
  return index;
}

export function summarizeStudentFees(
  student: FeeStudentLike,
  periods: FeePeriod[],
  paymentIndex: Map<string, number>
): FeeSummary {
  const months: FeeMonthRow[] = periods.map(({ month, year }) => {
    const payable = payableForMonth(student, month, year);
    const paid = paymentIndex.get(`${Number(student.id)}-${year}-${month}`) || 0;
    return { month, year, payable, paid, due: Math.max(0, payable - paid) };
  });

  const payable = months.reduce((s, m) => s + m.payable, 0);
  const paid = months.reduce((s, m) => s + m.paid, 0);
  const due = months.reduce((s, m) => s + m.due, 0);

  let status: FeeSummary["status"];
  if (due <= 0) status = "paid";
  else if (paid <= 0) status = "unpaid";
  else status = "partial";

  const lastPeriod = periods[periods.length - 1];
  const adm = admissionPeriod(student.admission_date);
  const enrolledInPeriod =
    !adm || !lastPeriod
      ? true
      : periodIndex(adm.year, adm.month) <= periodIndex(lastPeriod.year, lastPeriod.month);

  return { months, payable, paid, due, status, enrolledInPeriod };
}

/**
 * A student belongs in a fee list for the period when admitted by then, or
 * when money was already received for it (so real payments never vanish).
 */
export function isStudentRelevantForPeriod(summary: FeeSummary): boolean {
  return summary.enrolledInPeriod || summary.paid > 0;
}
