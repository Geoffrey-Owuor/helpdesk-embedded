"use client";

import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";

interface DropdownSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  // Spacing around the field, set by the panel it sits in
  className?: string;
}

// The search field at the top of a dropdown panel. rounded-lg matches the
// option rows below it and sits concentrically inside the panel's rounded-xl
// with its ~4px padding. Mounted only while the panel is open, so it takes
// focus on open - but only with a mouse or trackpad: on touch screens that
// would open the keyboard over the options.
const DropdownSearchInput = ({
  value,
  onChange,
  placeholder = "Search...",
  className = "",
}: DropdownSearchInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const clear = () => {
    onChange("");
    inputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-neutral-400"
        />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder.replace(/\.+$/, "")}
          autoComplete="off"
          className="h-8 w-full rounded-lg border border-neutral-200 bg-neutral-50 pr-8 pl-8 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-neutral-700 dark:bg-white/5 dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-blue-500 dark:focus:bg-transparent"
        />
        {value && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="absolute right-1.5 rounded-full p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-600 dark:hover:bg-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
};

export default DropdownSearchInput;
