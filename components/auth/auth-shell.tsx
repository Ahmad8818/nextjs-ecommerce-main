/** Consistent centered card layout for all auth pages (rendered inside the store NavBar/Footer). */
export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12 sm:py-20 bg-neutral-50/50">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-3xl border border-neutral-200/80 bg-white p-7 sm:p-10 shadow-card animate-fade-in">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-neutral-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && (
          <div className="text-center text-sm text-neutral-600 font-medium">{footer}</div>
        )}
      </div>
    </div>
  );
}

