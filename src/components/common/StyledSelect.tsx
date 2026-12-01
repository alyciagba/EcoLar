import { type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

interface StyledSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  variant?: "default" | "pill" | "compact";
  wrapperClassName?: string;
}

const VARIANT_CLASSES: Record<NonNullable<StyledSelectProps["variant"]>, string> = {
  default:
    "w-full appearance-none rounded-xl border border-slate-300/90 bg-white py-2.5 pl-3.5 pr-9 text-sm text-slate-900 shadow-2xs outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-emerald-500",
  pill:
    "appearance-none rounded-full border border-slate-300/90 bg-white py-1.5 pl-3.5 pr-8 text-xs font-semibold text-slate-700 shadow-2xs outline-none transition hover:border-slate-400 hover:bg-slate-50 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:focus:border-emerald-500",
  compact:
    "appearance-none rounded-xl border border-slate-200 bg-slate-50/90 py-1.5 pl-3 pr-8 text-sm font-semibold text-slate-900 outline-none transition hover:border-slate-300 hover:bg-slate-100 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-700/90",
};

export function StyledSelect({
  variant = "default",
  wrapperClassName = "",
  className = "",
  children,
  ...rest
}: StyledSelectProps) {
  return (
    <div className={`relative ${variant === "default" ? "w-full" : "inline-flex items-center"} ${wrapperClassName}`}>
      <select
        {...rest}
        className={`cursor-pointer ${VARIANT_CLASSES[variant]} ${className}`}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-400 ${
          variant === "default" ? "h-4 w-4 right-3" : "h-3.5 w-3.5"
        }`}
      />
    </div>
  );
}
