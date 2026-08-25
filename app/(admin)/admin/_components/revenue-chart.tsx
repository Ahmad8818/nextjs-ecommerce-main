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
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data} margin={{ top: 12, right: 12, left: 12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis
          dataKey="name"
          stroke="#737373"
          fontSize={11}
          fontWeight={600}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="#737373"
          fontSize={11}
          fontWeight={600}
          tickLine={false}
          axisLine={false}
          width={64}
          tickFormatter={(value) => compact(Number(value))}
        />
        <Tooltip
          cursor={{ fill: "rgba(0, 0, 0, 0.03)" }}
          formatter={(value) => [formatCurrency(Number(value)), "Revenue"]}
          contentStyle={{
            borderRadius: "12px",
            border: "1px solid rgba(0, 0, 0, 0.08)",
            boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.08)",
            fontSize: "12px",
            fontWeight: "600",
            backgroundColor: "#ffffff",
          }}
        />
        <Bar dataKey="total" fill="#171717" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default RevenueChart;

