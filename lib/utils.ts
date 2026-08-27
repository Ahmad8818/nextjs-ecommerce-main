import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
 
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Keep numeric form fields editable while preventing values such as "0150". */
export function normalizeNumericInput(value: string): string {
  if (value === "") return "";
  return value.replace(/^0+(?=\d)/, "");
}
