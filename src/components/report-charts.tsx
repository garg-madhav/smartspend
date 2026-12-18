"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const COLORS = ["#059669", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444", "#64748b", "#ec4899"];

export function ReportCharts({
  monthly,
  categories,
}: {
  monthly: { label: string; totalPaise: number }[];
  categories: { category: string; totalPaise: number }[];
}) {
  const monthlyData = monthly.map((m) => ({
    month: m.label,
    Approved: m.totalPaise / 100,
  }));
  const categoryData = categories.map((c) => ({
    name: c.category,
    value: c.totalPaise / 100,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/60 p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Approved spend — last 6 months (₹)</h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthlyData}>
            <defs>
              <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, "Approved"]} />
            <Bar dataKey="Approved" fill="url(#spendGradient)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>
      <section className="rounded-2xl border border-violet-100 bg-gradient-to-br from-white to-violet-50/60 p-5 shadow-sm">
        <h2 className="mb-3 font-semibold">Approved spend by category (₹)</h2>
        {categoryData.length === 0 ? (
          <p className="text-sm text-slate-500">No approved expenses yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={categoryData} dataKey="value" nameKey="name" outerRadius={90} label>
                {categoryData.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => [`₹${value.toLocaleString("en-IN")}`, "Approved"]} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </section>
    </div>
  );
}
