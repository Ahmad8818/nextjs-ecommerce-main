import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface AdminHeaderProps {
  title: string;
  description?: string;
  count?: number | string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title,
  description,
  count,
  breadcrumbs,
  actions,
}) => {
  return (
    <div className="mb-6 sm:mb-8 border-b border-neutral-200/80 pb-5">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-2 flex items-center gap-1.5 text-xs text-neutral-500 font-medium">
          <Link href="/admin" className="hover:text-neutral-900 transition-colors">
            Admin
          </Link>
          {breadcrumbs.map((item, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight size={12} className="text-neutral-400" />
              {item.href ? (
                <Link href={item.href} className="hover:text-neutral-900 transition-colors">
                  {item.label}
                </Link>
              ) : (
                <span className="text-neutral-900 font-semibold">{item.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">
              {title}
            </h1>
            {count !== undefined && (
              <span className="rounded-full bg-neutral-100 px-3 py-0.5 text-xs font-bold text-neutral-700 border border-neutral-200/60">
                {count}
              </span>
            )}
          </div>
          {description && (
            <p className="mt-1 text-sm text-neutral-500 max-w-2xl">{description}</p>
          )}
        </div>

        {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
      </div>
    </div>
  );
};

export default AdminHeader;
