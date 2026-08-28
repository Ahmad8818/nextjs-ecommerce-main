import { Button } from "@/components/ui/button";
import React from "react";
import AddIcon from "@mui/icons-material/Add";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type Props = {
  title: string;
  description: string;
  count?: number;
  url?: string;
  backUrl?: string;
  backLabel?: string;
};

const TitleHeader = ({ title, description, count, url, backUrl, backLabel = "Back" }: Props) => {
  return (
    <>
      {backUrl && (
        <Link
          href={backUrl}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-500 transition-colors hover:text-neutral-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </Link>
      )}
      <div className="flex border-b flex-col mb-4 pb-2 ">
        <div className="flex justify-between items-center">
          <h1 className="font-bold text-2xl">
            {title} {count !== undefined ? `(${count})` : ""}
          </h1>
          {url && (
            <Button asChild size="sm" className="bg-green-600">
              <Link href={url}>
                <AddIcon />
                Add New
              </Link>
            </Button>
          )}
        </div>
        <p className="text-gray-700 text-sm">{description}</p>
      </div>
    </>
  );
};

export default TitleHeader;
