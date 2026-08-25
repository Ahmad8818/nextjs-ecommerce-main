import React from "react";

type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "secondary";

interface AdminBadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  className?: string;
}

const VARIANTS: Record<BadgeVariant, string> = {
  success: "bg-emerald-50 text-emerald-700 border-emerald-200/60 font-semibold",
  warning: "bg-amber-50 text-amber-700 border-amber-200/60 font-semibold",
  danger: "bg-red-50 text-red-700 border-red-200/60 font-semibold",
  info: "bg-blue-50 text-blue-700 border-blue-200/60 font-semibold",
  neutral: "bg-neutral-100 text-neutral-700 border-neutral-200 font-medium",
  secondary: "bg-purple-50 text-purple-700 border-purple-200/60 font-semibold",
};

export const AdminBadge: React.FC<AdminBadgeProps> = ({
  children,
  variant = "neutral",
  size = "sm",
  className = "",
}) => {
  const sizeClasses = size === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border tracking-wide uppercase ${VARIANTS[variant]} ${sizeClasses} ${className}`}
    >
      {children}
    </span>
  );
};

export default AdminBadge;
