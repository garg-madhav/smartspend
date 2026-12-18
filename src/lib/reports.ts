/** Pure report aggregation helpers (unit-tested). Amounts in paise. */

export type DatedAmount = { date: Date; amountPaise: number };

export function monthlyTotals(items: DatedAmount[], months = 6, now = new Date()) {
  const result: { month: string; label: string; totalPaise: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    result.push({
      month: key,
      label: d.toLocaleString("en-IN", { month: "short", year: "2-digit" }),
      totalPaise: 0,
    });
  }
  const byMonth = new Map(result.map((r) => [r.month, r]));
  for (const item of items) {
    const key = `${item.date.getFullYear()}-${String(item.date.getMonth() + 1).padStart(2, "0")}`;
    const bucket = byMonth.get(key);
    if (bucket) bucket.totalPaise += item.amountPaise;
  }
  return result;
}

export function categoryShares(
  items: { category: string; amountPaise: number }[],
): { category: string; totalPaise: number; percent: number }[] {
  const totals = new Map<string, number>();
  for (const item of items) {
    totals.set(item.category, (totals.get(item.category) ?? 0) + item.amountPaise);
  }
  const grand = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([category, totalPaise]) => ({
      category,
      totalPaise,
      percent: grand > 0 ? Math.round((totalPaise / grand) * 100) : 0,
    }))
    .sort((a, b) => b.totalPaise - a.totalPaise);
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const escape = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [headers, ...rows].map((row) => row.map(escape).join(",")).join("\n");
}
