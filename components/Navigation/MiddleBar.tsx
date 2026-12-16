"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useFocusTrapping } from "@/hooks/useFocusTrapping";
import { useRouter, usePathname } from "next/navigation";
import { useUser } from "@/contexts/UserContext";
import {
  Search,
  LayoutDashboard,
  CirclePlus,
  MailPlus,
  ShieldPlus,
  ShieldUser,
  NotebookPen,
  ChevronLeft,
  SlidersHorizontal,
  ChartColumnBig,
} from "lucide-react";
import SearchArea from "./SearchArea";
import ClientPortal from "../Modules/ClientPortal";
import { hasFeatureAccess, FEATURES } from "@/lib/FeatureAccess";
import { useDashboardModalsStore } from "@/store/useDashboardModalsStore";
import { MAIL_DISPATCH_HREF, NEW_ISSUE_HREF } from "@/lib/dashboardNav";

// The search bar is only rendered in the header from the "custom" breakpoint
// up (--breakpoint-custom in css/globals.css), so search is desktop-only
const DESKTOP_QUERY = "(min-width: 1200px)";

// Matches the longest exit animation in globals.css (.modal-backdrop[data-closing])
const EXIT_DURATION_MS = 180;

type BarRect = { top: number; left: number; width: number };

const measure = (el: HTMLElement): BarRect => {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width };
};

// The panel opens over the bar itself, at its position and width, so it reads
// as the bar expanding rather than a separate modal
const MiddleBar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [rect, setRect] = useState<BarRect | null>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Stay mounted for the exit fade after `isOpen` turns false (as Modal does)
  const [present, setPresent] = useState(isOpen);
  if (isOpen && !present) setPresent(true);
  const closing = present && !isOpen;

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setPresent(false), EXIT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  const closePanel = useCallback(() => setIsOpen(false), []);

  // Tab cycles inside the panel, Escape closes it, and focus goes back to
  // where it was (the bar, when it was clicked) on close
  useFocusTrapping(panelRef, isOpen, closePanel);

  const openPanel = useCallback(() => {
    const el = barRef.current;
    // The bar is display:none below the custom breakpoint
    if (!el || el.offsetParent === null) return;
    setRect(measure(el));
    setIsOpen(true);
  }, []);

  const togglePanel = useCallback(() => {
    if (isOpen) setIsOpen(false);
    else openPanel();
  }, [isOpen, openPanel]);

  // Openers for the dashboard-wide new issue modal and admin panel
  const setIsAdminPanelOpen = useDashboardModalsStore(
    (state) => state.setIsAdminPanelOpen,
  );

  const router = useRouter();
  const pathname = usePathname();
  const { role, isSuper, specialAccess } = useUser();

  // --- Keyboard & Click Outside Listeners ---
  useEffect(() => {
    // Handle '/' to toggle (Escape is handled by useFocusTrapping)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if the user is typing in a text input or textarea somewhere else
      const target = e.target as HTMLElement;

      if (
        ["INPUT", "TEXTAREA"].includes(target.tagName) ||
        target.isContentEditable
      ) {
        return;
      }

      if (e.key === "/" && window.matchMedia(DESKTOP_QUERY).matches) {
        e.preventDefault(); // Prevent typing the '/' character
        togglePanel();
      }

      // Ctrl + Left Arrow to navigate back
      if (e.ctrlKey && e.key === "ArrowLeft") {
        e.preventDefault();
        router.back();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [router, togglePanel]);

  // Follow the bar while open: the window resizing or the sidebar expanding /
  // collapsing (Shift+S, which doesn't resize the window) both move it. The
  // sidebar can move the bar without resizing it, so watch the header too.
  useEffect(() => {
    const el = barRef.current;
    if (!isOpen || !el) return;
    const update = () => {
      if (el.offsetParent !== null) setRect(measure(el));
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    const header = el.closest("header");
    if (header) observer.observe(header);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [isOpen]);

  // Close when the window shrinks below the breakpoint and the bar disappears,
  // so the overlay doesn't stay open with nothing on screen to close it
  useEffect(() => {
    const mql = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setIsOpen(false);
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  // --- Navigation Helper ---
  const handleNavigation = (path: string) => {
    setIsOpen(false); // Close dropdown on navigate
    if (pathname === path) return;
    router.push(path);
  };

  return (
    <>
      {/* max-w-xl minus px-8: a 512px bar, which the panel matches */}
      <div className="w-full max-w-xl px-8">
        <button
          ref={barRef}
          type="button"
          onClick={togglePanel}
          aria-label="Quick navigation and issue search"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-keyshortcuts="/"
          className="group relative flex h-10 w-full cursor-pointer items-center rounded-xl border border-neutral-200 bg-white pr-4 pl-10 text-sm text-neutral-400 transition-colors group-hover:text-neutral-600 hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900/50 dark:text-neutral-500 dark:group-hover:text-neutral-300 dark:hover:border-neutral-700"
        >
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 group-hover:text-neutral-600 dark:group-hover:text-neutral-300">
            <Search className="h-4.5 w-4.5" />
          </div>
          <span className="inline-flex flex-1 items-center text-left group-hover:text-neutral-600 dark:group-hover:text-neutral-300">
            Press{" "}
            <kbd className="mx-2 rounded-md border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-xs font-semibold dark:border-neutral-700 dark:bg-neutral-800">
              /
            </kbd>{" "}
            to toggle...
          </span>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 group-hover:text-neutral-600 dark:group-hover:text-neutral-300">
            <SlidersHorizontal className="h-4.5 w-4.5" />
          </div>
        </button>
      </div>

      {/* ── PANEL ── (portaled so the backdrop covers the whole viewport, panel corners included) */}
      {present && rect && (
        <ClientPortal>
          <div
            data-closing={closing || undefined}
            onClick={() => setIsOpen(false)}
            className="modal-backdrop fixed inset-0 z-100 bg-black/60 dark:bg-black/80"
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Quick navigation and issue search"
              data-closing={closing || undefined}
              onClick={(e) => e.stopPropagation()}
              style={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                maxHeight: `min(40rem, calc(100dvh - ${rect.top}px - 1rem))`,
              }}
              className="middle-bar-panel fixed flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-[0_16px_40px_-12px_rgba(0,0,0,0.15)] dark:border-neutral-800 dark:bg-neutral-950 dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.5)]"
            >
              <SearchArea closeBar={() => setIsOpen(false)}>
                {/* Quick Links (Rounded Pills) */}
                <div className="shrink-0 border-b border-neutral-100 p-4 dark:border-neutral-800">
                  <h3 className="mb-3 text-xs font-semibold tracking-wider text-neutral-400 uppercase">
                    Quick Navigation
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <PillButton
                      icon={<LayoutDashboard size={14} />}
                      label="Home"
                      onClick={() => handleNavigation("/dashboard")}
                    />

                    <PillButton
                      icon={<CirclePlus size={14} />}
                      label="New Issue"
                      onClick={() => handleNavigation(NEW_ISSUE_HREF)}
                      accent
                    />

                    <PillButton
                      icon={<NotebookPen size={14} />}
                      label="Articles"
                      onClick={() => handleNavigation("/dashboard/articles")}
                    />

                    {isSuper && (
                      <PillButton
                        icon={<ShieldPlus size={14} />}
                        label="Super Admin"
                        onClick={() =>
                          handleNavigation("/dashboard/superadmin")
                        }
                      />
                    )}

                    {isSuper && (
                      <PillButton
                        icon={<MailPlus size={14} />}
                        label="Mail Dispatch"
                        onClick={() => handleNavigation(MAIL_DISPATCH_HREF)}
                      />
                    )}

                    {/* Issues Analytics */}
                    {hasFeatureAccess(
                      { role, specialAccess },
                      FEATURES.ANALYTICS,
                    ) && (
                      <PillButton
                        icon={<ChartColumnBig size={14} />}
                        label="Analytics"
                        onClick={() => handleNavigation("/dashboard/analytics")}
                      />
                    )}

                    {/* Trigger opening of the admin panel */}
                    {role === "admin" && (
                      <PillButton
                        icon={<ShieldUser size={14} />}
                        label="Admin Panel"
                        onClick={() => {
                          setIsAdminPanelOpen(true);
                          setIsOpen(false);
                        }}
                      />
                    )}

                    <PillButton
                      icon={<ChevronLeft size={14} />}
                      label="Back"
                      onClick={() => {
                        router.back();
                        setIsOpen(false);
                      }}
                    />
                  </div>
                </div>
              </SearchArea>
            </div>
          </div>
        </ClientPortal>
      )}
    </>
  );
};

// ─── Subcomponent: Pill Button ───────────────────────────────────────────────

type PillButtonProps = {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  accent?: boolean; // Used to highlight primary actions like "New Issue"
};

const PillButton = ({
  icon,
  label,
  onClick,
  accent = false,
}: PillButtonProps) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-all active:scale-95 ${
      accent
        ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-900/50 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/40"
        : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-900"
    } `}
  >
    {icon}
    <span>{label}</span>
  </button>
);

export default MiddleBar;
