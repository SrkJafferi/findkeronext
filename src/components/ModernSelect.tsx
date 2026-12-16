"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

interface ModernSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  className?: string;
  menuClassName?: string;
  align?: "left" | "right";
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  placement: "bottom" | "top";
}

export function ModernSelect({
  value,
  onChange,
  options,
  ariaLabel,
  className = "",
  menuClassName = "",
  align = "left",
}: ModernSelectProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 190), 320);
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, viewportW - width - 8));

    const menuMaxHeight = 288;
    const spaceBelow = viewportH - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const placement: "bottom" | "top" =
      spaceBelow < Math.min(menuMaxHeight, 180) && spaceAbove > spaceBelow ? "top" : "bottom";

    setPosition({
      left,
      width,
      placement,
      ...(placement === "bottom"
        ? { top: rect.bottom + 8 }
        : { bottom: viewportH - rect.top + 8 }),
    });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        rootRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function handleReposition() {
      updatePosition();
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updatePosition]);

  const menu =
    open && position
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              left: position.left,
              width: position.width,
              zIndex: 80,
              ...(position.placement === "bottom"
                ? { top: position.top }
                : { bottom: position.bottom }),
            }}
            className={`bg-white border border-[#d8dde7] rounded-2xl shadow-[0_18px_45px_-10px_rgba(11,26,51,0.35)] ring-1 ring-black/5 p-1.5 max-h-72 overflow-y-auto ${menuClassName}`}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 text-left px-3 py-2.5 rounded-xl text-sm transition cursor-pointer ${
                    isSelected
                      ? "bg-[#e8f6ef] text-[#0a6b49] font-semibold"
                      : "text-[#0f1d36] hover:bg-[#f3f6fa]"
                  }`}
                >
                  <span>{option.label}</span>
                  {isSelected && <Check className="w-4 h-4 shrink-0 text-[#0f8a5f]" />}
                </button>
              );
            })}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 opacity-60 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {menu}
    </div>
  );
}
