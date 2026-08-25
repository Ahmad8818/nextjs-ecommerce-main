import React from "react";
import { LucideIcon } from "lucide-react";

interface AdminStatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  badge?: {
    label: string;
    variant?: "success" | "warning" | "danger" | "info" | "neutral";
  };
  onClick?: () => void;
  className?: string;
}

export const AdminStatCard: React.FC<AdminStatCardProps> = ({
  label,
  value,
  subtitle,
  icon: Icon,
  badge,
  onClick,
  className = "",
}) => {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-card transition-all duration-150 ${
        onClick ? "cursor-pointer hover:border-neutral-300 hover:shadow-float" : ""
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          {label}
        </span>
        <div className="p-2.5 rounded-xl bg-neutral-100/80 text-neutral-700">
          <Icon size={18} />
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">
          {value}
        </span>
        {badge && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
              badge.variant === "danger"
                ? "bg-red-50 text-red-700 border-red-200"
                : badge.variant === "warning"
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : badge.variant === "success"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-neutral-100 text-neutral-700 border-neutral-200"
            }`}
          >
            {badge.label}
          </span>
        )}
      </div>

      {subtitle && (
        <p className="mt-1 text-xs text-neutral-500 font-medium">{subtitle}</p>
      )}
    </div>
  );
};

export default AdminStatCard;
