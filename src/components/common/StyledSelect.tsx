import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

interface StyledSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  variant?: "default" | "pill" | "compact";
  wrapperClassName?: string;
}

interface ParsedOption {
  value: string;
  label: string;
  disabled: boolean;
}

interface PopoverPosition {
  top: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
  openUpward: boolean;
}

function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

function parseOptions(children: ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;

    if (child.type === Fragment) {
      const fragProps = child.props as { children?: ReactNode };
      result.push(...parseOptions(fragProps.children));
      return;
    }

    if (child.type === "option") {
      const optEl = child as ReactElement<{
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      }>;
      const label = extractNodeText(optEl.props.children).trim();
      const value =
        optEl.props.value !== undefined ? String(optEl.props.value) : label;
      result.push({
        value,
        label: label || value,
        disabled: Boolean(optEl.props.disabled),
      });
    }
  });

  return result;
}

const TRIGGER_VARIANT_CLASSES: Record<
  NonNullable<StyledSelectProps["variant"]>,
  string
> = {
  default:
    "w-full rounded-xl border border-slate-300/90 bg-white py-2.5 pl-3.5 pr-9 text-base md:text-sm text-slate-900 shadow-2xs hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-emerald-500",
  pill:
    "rounded-full border border-slate-300/90 bg-white py-1.5 pl-3.5 pr-8 text-base md:text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-400 hover:bg-slate-50 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:focus:border-emerald-500",
  compact:
    "rounded-xl border border-slate-200 bg-slate-50/90 py-1.5 pl-3 pr-8 text-base md:text-sm font-semibold text-slate-900 hover:border-slate-300 hover:bg-slate-100 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-700/90",
};

const ANIMATION_MS = 180;

export function StyledSelect({
  variant = "default",
  wrapperClassName = "",
  className = "",
  children,
  value,
  defaultValue,
  onChange,
  disabled = false,
  id,
  name,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: StyledSelectProps) {
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;

  const options = useMemo(() => parseOptions(children), [children]);

  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? ""
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value) : internalValue;

  const selectedIndex = useMemo(() => {
    const idx = options.findIndex((o) => o.value === currentValue);
    return idx >= 0 ? idx : 0;
  }, [options, currentValue]);

  const selectedOption = options[selectedIndex] ?? options[0] ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(selectedIndex);
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const margin = 12;
    const gap = 6;
    const estimatedListHeight = Math.min(272, options.length * 42 + 16);

    const spaceBelow = viewportH - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < estimatedListHeight && spaceAbove > spaceBelow;

    const availableHeight = Math.max(120, Math.min(272, (openUpward ? spaceAbove : spaceBelow) - gap));
    const minWidth = Math.min(Math.max(rect.width, 180), viewportW - margin * 2);
    const maxWidth = Math.min(Math.max(rect.width + 64, 280), viewportW - margin * 2);

    let left = rect.left;
    if (left + minWidth > viewportW - margin) {
      left = Math.max(margin, viewportW - margin - minWidth);
    }

    const top = openUpward
      ? Math.max(margin, rect.top - gap)
      : Math.min(viewportH - margin, rect.bottom + gap);

    setPosition({
      top,
      left,
      minWidth,
      maxWidth,
      maxHeight: availableHeight,
      openUpward,
    });
  }, [options.length]);

  const openMenu = useCallback(() => {
    if (disabled || options.length === 0) return;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setHighlightedIndex(selectedIndex);
    updatePosition();
    setIsOpen(true);
    setIsMounted(true);
  }, [disabled, options.length, selectedIndex, updatePosition]);

  const closeMenu = useCallback((returnFocus = false) => {
    setIsOpen(false);
    setIsVisible(false);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsMounted(false);
      closeTimerRef.current = null;
    }, ANIMATION_MS);

    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  // Dispara transição de entrada após montagem do portal
  useEffect(() => {
    if (!isOpen || !isMounted) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setIsVisible(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [isOpen, isMounted]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Fecha ao clicar fora e atualiza posição ao rolar/redimensionar
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        listboxRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    const handleScrollOrResize = (event: Event) => {
      // Se o scroll aconteceu dentro da própria lista de opções, não reposiciona
      if (
        event.type === "scroll" &&
        listboxRef.current &&
        event.target instanceof Node &&
        listboxRef.current.contains(event.target)
      ) {
        return;
      }
      updatePosition();
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen, closeMenu, updatePosition]);

  // Garante visibilidade do item destacado ao abrir ou navegar por teclado
  useEffect(() => {
    if (!isOpen || !listboxRef.current) return;
    const activeEl = listboxRef.current.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [isOpen, highlightedIndex]);

  const selectOption = useCallback(
    (option: ParsedOption) => {
      if (option.disabled) return;
      if (!isControlled) {
        setInternalValue(option.value);
      }
      if (onChange && option.value !== currentValue) {
        const syntheticTarget = {
          value: option.value,
          name: name ?? "",
          id: id ?? "",
        } as HTMLSelectElement;
        const syntheticEvent = {
          target: syntheticTarget,
          currentTarget: syntheticTarget,
        } as ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      closeMenu(true);
    },
    [isControlled, onChange, currentValue, name, id, closeMenu]
  );

  const findNextEnabledIndex = (start: number, delta: 1 | -1): number => {
    if (options.length === 0) return 0;
    let idx = start;
    for (let i = 0; i < options.length; i++) {
      idx = (idx + delta + options.length) % options.length;
      if (!options[idx].disabled) return idx;
    }
    return start;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        if (!isOpen) {
          openMenu();
        } else {
          setHighlightedIndex((prev) => findNextEnabledIndex(prev, 1));
        }
        break;
      }
      case "ArrowUp": {
        event.preventDefault();
        if (!isOpen) {
          openMenu();
        } else {
          setHighlightedIndex((prev) => findNextEnabledIndex(prev, -1));
        }
        break;
      }
      case "Home": {
        if (isOpen) {
          event.preventDefault();
          const first = options.findIndex((o) => !o.disabled);
          if (first >= 0) setHighlightedIndex(first);
        }
        break;
      }
      case "End": {
        if (isOpen) {
          event.preventDefault();
          for (let i = options.length - 1; i >= 0; i--) {
            if (!options[i].disabled) {
              setHighlightedIndex(i);
              break;
            }
          }
        }
        break;
      }
      case "Enter":
      case " ": {
        event.preventDefault();
        if (!isOpen) {
          openMenu();
        } else if (options[highlightedIndex]) {
          selectOption(options[highlightedIndex]);
        }
        break;
      }
      case "Escape": {
        if (isOpen) {
          event.preventDefault();
          closeMenu(true);
        }
        break;
      }
      case "Tab": {
        if (isOpen) {
          closeMenu(false);
        }
        break;
      }
      default:
        break;
    }
  };

  const popover =
    isMounted && position && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            style={{
              top: position.top,
              left: position.left,
              minWidth: position.minWidth,
              maxWidth: position.maxWidth,
              maxHeight: position.maxHeight,
              transform: position.openUpward
                ? `translateY(calc(-100% + ${isVisible ? "0px" : "6px"})) scale(${isVisible ? 1 : 0.98})`
                : `translateY(${isVisible ? "0px" : "-6px"}) scale(${isVisible ? 1 : 0.98})`,
            }}
            className={`fixed z-[100] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-xl shadow-slate-900/12 backdrop-blur-md transition-[opacity,transform] duration-[180ms] ease-out dark:border-slate-700/85 dark:bg-slate-900/95 dark:shadow-black/50 ${
              position.openUpward ? "origin-bottom" : "origin-top"
            } ${isVisible ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            {options.map((option, idx) => {
              const isSelected = option.value === currentValue;
              const isHighlighted = idx === highlightedIndex;

              return (
                <button
                  key={`${option.value}-${idx}`}
                  type="button"
                  role="option"
                  id={`${listboxId}-opt-${idx}`}
                  data-option-index={idx}
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectOption(option)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-base transition-colors duration-150 md:text-sm ${
                    option.disabled
                      ? "cursor-not-allowed text-slate-400 opacity-50 dark:text-slate-500"
                      : isSelected
                      ? "cursor-pointer bg-emerald-50/95 font-semibold text-emerald-900 dark:bg-emerald-950/65 dark:text-emerald-200"
                      : isHighlighted
                      ? "cursor-pointer bg-slate-100/90 text-slate-900 dark:bg-slate-800/85 dark:text-slate-100"
                      : "cursor-pointer text-slate-700 hover:bg-slate-100/90 dark:text-slate-200 dark:hover:bg-slate-800/85"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && (
                    <Check
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      className={`relative ${
        variant === "default" ? "w-full" : "inline-flex items-center"
      } ${wrapperClassName}`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isMounted ? listboxId : undefined}
        aria-activedescendant={
          isOpen ? `${listboxId}-opt-${highlightedIndex}` : undefined
        }
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`relative inline-flex cursor-pointer items-center justify-between text-left outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${TRIGGER_VARIANT_CLASSES[variant]} ${
          isOpen
            ? "border-emerald-600 ring-2 ring-emerald-600/20 dark:border-emerald-500"
            : ""
        } ${className}`}
      >
        <span className="block truncate">
          {selectedOption?.label ?? "Selecione..."}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 transition-transform duration-200 ease-out dark:text-slate-400 ${
            variant === "default" ? "right-3 h-4 w-4" : "right-2.5 h-3.5 w-3.5"
          } ${isOpen ? "rotate-180 text-emerald-600 dark:text-emerald-400" : ""}`}
        />
      </button>

      {name && <input type="hidden" name={name} value={currentValue} />}
      {popover}
    </div>
  );
}
