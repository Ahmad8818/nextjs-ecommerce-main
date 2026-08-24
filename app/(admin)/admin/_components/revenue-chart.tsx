"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/currency";

type Point = { name: string; total: number };

/** Compact axis labels: 12,500 -> ₨ 12.5k, 2,000,000 -> ₨ 2M. */
function compact(value: number): string {
  if (value >= 1_000_000) return `₨ ${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₨ ${(value / 1_000).toFixed(1)}k`;
  return `₨ ${value}`;
}

const RevenueChart = ({ data }: { data: Point[] }) => {
  return (
    <ResponsiveContainer width="100%" height={340}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eee" vertical={false} />
        <XAxis
          dataKey="name"
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          width={64}
          tickFormatter={(value) => compact(Number(value))}
        />
        <Tooltip
          cursor={{ fill: "rgba(0,0,0,0.04)" }}
          formatter={(value) => [formatCurrency(Number(value)), "Revenue"]}
          contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 13 }}
        />
        <Bar dataKey="total" fill="#16a34a" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default RevenueChart;
