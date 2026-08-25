import Link from "next/link";
import { ArrowRight } from "lucide-react";

type TitleHeaderProps = {
  title: string;
  url: string;
  subtitle?: string;
};

const TitleHeader = ({ title, url, subtitle }: TitleHeaderProps) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-4 py-4 mt-10 mb-4">
      <div>
        <h2 className="font-extrabold text-2xl sm:text-3xl text-neutral-900 tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-neutral-500 mt-1">{subtitle}</p>}
      </div>
      <Link
        className="group inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-900 hover:text-black transition-colors"
        href={url}
      >
        <span>Explore all</span>
        <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
      </Link>
    </div>
  );
};

export default TitleHeader;

