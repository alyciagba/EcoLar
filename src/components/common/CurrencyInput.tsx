import { type FocusEvent, type InputHTMLAttributes } from "react";
import {
  formatCurrencyInput,
  isZeroLikeInput,
  parseCurrencyInput,
  sanitizeCurrencyInput,
} from "../../utils/numericInput";

interface CurrencyInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "inputMode" | "size"
  > {
  value: string;
  onValueChange: (nextValue: string) => void;
  emptyOnZero?: boolean;
  size?: "default" | "compact";
  wrapperClassName?: string;
}

export function CurrencyInput({
  value,
  onValueChange,
  emptyOnZero = false,
  size = "default",
  wrapperClassName = "",
  className = "",
  onFocus,
  onBlur,
  placeholder = "0,00",
  ...rest
}: CurrencyInputProps) {
  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    if (isZeroLikeInput(value)) {
      onValueChange("");
    }
    onFocus?.(e);
  };

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    const trimmed = value.trim();
    if (!trimmed) {
      onValueChange("");
    } else {
      const parsed = parseCurrencyInput(trimmed);
      if (parsed !== null && parsed >= 0) {
        onValueChange(formatCurrencyInput(parsed, { emptyOnZero }));
      }
    }
    onBlur?.(e);
  };

  const sizeClasses =
    size === "compact"
      ? "py-2 pl-10 pr-3 text-base md:text-xs rounded-lg"
      : "py-2.5 pl-11 pr-3.5 text-base md:text-sm rounded-xl";

  return (
    <div className={`relative w-full ${wrapperClassName}`}>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 select-none font-mono font-semibold text-slate-500 dark:text-slate-400 ${
          size === "compact" ? "text-xs" : "text-sm"
        }`}
      >
        R$
      </span>
      <input
        {...rest}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={(e) => onValueChange(sanitizeCurrencyInput(e.target.value))}
        className={`w-full border border-slate-300/90 bg-white font-mono tabular-nums text-slate-900 outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-emerald-500 ${sizeClasses} ${className}`}
      />
    </div>
  );
}
