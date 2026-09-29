/** Standard reducing-balance EMI loan math. Amounts in paise. */

export function emiAmount(principal: number, annualRateBps: number, tenureMonths: number): number {
  const r = annualRateBps / 10_000 / 12;
  if (r === 0) return Math.round(principal / tenureMonths);
  const f = Math.pow(1 + r, tenureMonths);
  return Math.round((principal * r * f) / (f - 1));
}

export interface ScheduleRow {
  n: number;
  /** YYYY-MM-DD */
  date: string;
  emi: number;
  interest: number;
  principal: number;
  balance: number;
}

export function amortizationSchedule(
  principal: number,
  annualRateBps: number,
  tenureMonths: number,
  firstEmiDate: string,
): ScheduleRow[] {
  const r = annualRateBps / 10_000 / 12;
  const emi = emiAmount(principal, annualRateBps, tenureMonths);
  const rows: ScheduleRow[] = [];
  let bal = principal;
  const [y, m, d] = firstEmiDate.split("-").map(Number);
  for (let n = 1; n <= tenureMonths && bal > 0; n++) {
    const interest = Math.round(bal * r);
    let princ = emi - interest;
    if (n === tenureMonths || princ > bal) princ = bal;
    bal = bal - princ;
    const dt = new Date(Date.UTC(y, m - 1 + (n - 1), 1));
    const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    dt.setUTCDate(Math.min(d, last));
    rows.push({ n, date: dt.toISOString().slice(0, 10), emi: princ + interest, interest, principal: princ, balance: bal });
  }
  return rows;
}

/** Outstanding balance on `asOf` (after all EMIs dated on or before it). */
export function outstandingOn(schedule: ScheduleRow[], principal: number, asOf: string): number {
  let bal = principal;
  for (const row of schedule) {
    if (row.date <= asOf) bal = row.balance;
    else break;
  }
  return bal;
}
