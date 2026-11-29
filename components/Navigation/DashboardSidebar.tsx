"use client";
import {
  Keyboard,
  CircleQuestionMark,
  HousePlug,
  ExternalLink,
  LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useUser } from "@/contexts/UserContext";
import MobileSideBar from "./MobileSideBar";
import { usePathname, useRouter } from "next/navigation";
import ClientPortal from "../Modules/ClientPortal";
import { useSidebarToggleStore } from "@/store/useSidebarToggleStore";
import { useDashboardModalsStore } from "@/store/useDashboardModalsStore";
import { DashBoardLogo } from "../Modules/DashBoardLogo";
import { useIsEmbedd } from "@/hooks/useIsEmbedd";
import { hubUrl } from "@/lib/basePath";
import {
  DashboardNavAction,
  NEW_ISSUE_HREF,
  DashboardNavItem,
  HOME_NAV_ITEM,
  NAV_ITEM_ACTIVE_CLASSES,
  NAV_ITEM_INACTIVE_CLASSES,
  getDashboardNavGroups,
  isNavItemActive,
} from "@/lib/dashboardNav";

// Keyboard focus ring for sidebar rows, offset from the page background
const FOCUS_RING_CLASSES =
  "outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-50 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";

const rowClass = (isActive: boolean, expanded: boolean) =>
  `flex min-h-10 w-full min-w-0 items-center gap-3 rounded-xl text-left text-sm font-medium transition-colors ${FOCUS_RING_CLASSES} ${
    expanded ? "px-3 py-2" : "justify-center"
  } ${isActive ? NAV_ITEM_ACTIVE_CLASSES : NAV_ITEM_INACTIVE_CLASSES}`;

const DashboardSidebar = () => {
  const user = useUser();
  const expanded = useSidebarToggleStore((state) => state.sidebarExpanded);
  const showMobileSidebar = useSidebarToggleStore(
    (state) => state.showMobileSidebar,
  );
  const setShowMobileSidebar = useSidebarToggleStore(
    (state) => state.setShowMobileSidebar,
  );
  const setIsAdminPanelOpen = useDashboardModalsStore(
    (state) => state.setIsAdminPanelOpen,
  );

  const isEmbedded = useIsEmbedd();

  const pathname = usePathname();
  const router = useRouter();

  // New Issue Keyboard Shortcut Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if the user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (
        ["INPUT", "TEXTAREA"].includes(target.tagName) ||
        target.isContentEditable
      ) {
        return;
      }
      // Listen for Ctrl + Q
      if (e.ctrlKey && e.key.toLowerCase() === "q") {
        e.preventDefault(); // Prevent any default browser behavior
        router.push(NEW_ISSUE_HREF);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  const runAction = (action: DashboardNavAction) => {
    if (action === "adminPanel") setIsAdminPanelOpen(true);
  };

  const groups = getDashboardNavGroups(user);

  return (
    <>
      {/* Mobile overlay sidebar (opened from the topbar menu button) */}
      <MobileSideBar
        sideBarOpen={showMobileSidebar}
        setSideBarOpen={setShowMobileSidebar}
      />

      {/* Desktop sidebar: labelled, or collapsed to an icon rail with tooltips.
          Resizes instantly (no animation), like the content panel beside it. */}
      <aside
        className={`custom:flex fixed top-0 bottom-0 left-0 hidden flex-col pb-2 ${expanded ? "w-64" : "w-19"}`}
      >
        {/* Logo — mt-2 + h-14 lines it up with the in-panel topbar */}
        <div
          className={`mt-2 flex h-14 shrink-0 items-center ${expanded ? "px-5" : "justify-center"}`}
        >
          <DashBoardLogo isSideBarOpen={expanded} />
        </div>

        {/* Scrolls when the window is too short for every item */}
        <nav
          aria-label="Main"
          className="small-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-2"
        >
          <SidebarRow
            item={HOME_NAV_ITEM}
            isActive={isNavItemActive(HOME_NAV_ITEM, pathname)}
            expanded={expanded}
            onAction={runAction}
          />

          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`nav-${group.key}`}>
              <h2
                id={`nav-${group.key}`}
                className={
                  expanded
                    ? "mb-1.5 truncate px-3 text-[11px] font-bold tracking-[0.12em] text-neutral-500 uppercase"
                    : "sr-only"
                }
              >
                {group.label}
              </h2>
              {/* Collapsed: a short rule stands in for the heading */}
              {!expanded && (
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2 h-px w-6 bg-neutral-200 dark:bg-neutral-800"
                />
              )}
              <ul className="flex flex-col gap-1">
                {group.items.map((item) => (
                  <li key={item.key}>
                    <SidebarRow
                      item={item}
                      isActive={isNavItemActive(item, pathname)}
                      expanded={expanded}
                      onAction={runAction}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

        {/* Leaving HelpDesk: the Apps Hub (not when embedded in it) and the manual */}
        <div className="mx-3 flex shrink-0 flex-col gap-1 border-t border-neutral-200 pt-2 dark:border-neutral-800">
          {!isEmbedded && hubUrl && (
            <SidebarExternalRow
              href={hubUrl}
              nativeAnchor={true}
              Icon={HousePlug}
              label="Apps Hub"
              expanded={expanded}
            />
          )}
          <SidebarExternalRow
            href="/manual"
            openInNewTab={true}
            Icon={CircleQuestionMark}
            label="User Manual"
            expanded={expanded}
          />
        </div>
      </aside>
    </>
  );
};

// ─── Small helpers ────────────────────────────────────────────────────────────

// Collapsed rail only: shows the label on hover and keyboard focus, at the
// row's right-edge midpoint, portaled so the nav's scroller can't clip it
const useRailTooltip = (enabled: boolean) => {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );

  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({ top: rect.top + rect.height / 2, left: rect.right });
  };
  const hide = () => setCoords(null);

  return {
    coords: enabled ? coords : null,
    handlers: {
      onMouseEnter: show,
      onMouseLeave: hide,
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        // Keyboard focus only, not the focus a click leaves behind
        if (e.currentTarget.matches(":focus-visible")) show(e);
      },
      onBlur: hide,
      // A click navigates or opens a modal; don't leave the tooltip behind
      onClick: hide,
    },
  };
};

type RailTooltipProps = {
  coords: { top: number; left: number };
  message: string;
  showKeyboardIcon?: boolean;
};

const RailTooltip = ({
  coords,
  message,
  showKeyboardIcon = false,
}: RailTooltipProps) => (
  <ClientPortal>
    <div
      // Fixed at the measured spot, so scrolling doesn't move it
      style={{ top: coords.top, left: coords.left }}
      className="pointer-events-none fixed z-9999 ml-3 -translate-y-1/2"
    >
      <div className="relative flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg dark:bg-white dark:text-neutral-900">
        {showKeyboardIcon && (
          <Keyboard
            size={14}
            className="shrink-0 text-neutral-400 dark:text-neutral-500"
          />
        )}
        {message}

        {/* Tail pointing left */}
        <div className="absolute top-1/2 -left-1 h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-sm bg-neutral-900 dark:bg-white" />
      </div>
    </div>
  </ClientPortal>
);

// A nav entry: a page link, or a button that opens a dashboard modal
const SidebarRow = ({
  item,
  isActive,
  expanded,
  onAction,
}: {
  item: DashboardNavItem;
  isActive: boolean;
  expanded: boolean;
  onAction: (action: DashboardNavAction) => void;
}) => {
  const { coords, handlers } = useRailTooltip(!expanded);
  const tooltip = item.shortcut
    ? `${item.label} · ${item.shortcut}`
    : item.label;

  const content = (
    <>
      <item.Icon
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        strokeWidth={isActive ? 2.25 : 2}
      />
      {expanded && (
        <>
          <span className="flex-1 truncate">{item.label}</span>
          {item.shortcut && (
            <kbd className="shrink-0 font-sans text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
              {item.shortcut.replace(/ \+ /g, " ")}
            </kbd>
          )}
        </>
      )}
    </>
  );

  return (
    <>
      {item.kind === "link" ? (
        <Link
          href={item.href}
          // Collapsed, the label is only in the tooltip
          aria-label={expanded ? undefined : item.label}
          aria-current={isActive ? "page" : undefined}
          aria-keyshortcuts={item.shortcut?.replace(/ \+ /g, "+")}
          {...handlers}
          className={rowClass(isActive, expanded)}
        >
          {content}
        </Link>
      ) : (
        <button
          type="button"
          aria-label={expanded ? undefined : item.label}
          aria-keyshortcuts={item.shortcut?.replace(/ \+ /g, "+")}
          {...handlers}
          onClick={() => {
            handlers.onClick();
            onAction(item.action);
          }}
          className={rowClass(false, expanded)}
        >
          {content}
        </button>
      )}

      {coords && (
        <RailTooltip
          coords={coords}
          message={tooltip}
          showKeyboardIcon={!!item.shortcut}
        />
      )}
    </>
  );
};

type SidebarExternalRowProps = {
  href: string;
  Icon: LucideIcon;
  label: string;
  expanded: boolean;
  // Plain <a> that bypasses basePath (e.g. the Apps Hub)
  nativeAnchor?: boolean;
  openInNewTab?: boolean;
};

// A row leaving the dashboard (Apps Hub, user manual)
const SidebarExternalRow = ({
  href,
  Icon,
  label,
  expanded,
  nativeAnchor = false,
  openInNewTab = false,
}: SidebarExternalRowProps) => {
  const { coords, handlers } = useRailTooltip(!expanded);

  const linkProps = {
    href,
    ...handlers,
    "aria-label": expanded
      ? undefined
      : openInNewTab
        ? `${label} (opens in a new tab)`
        : label,
    className: rowClass(false, expanded),
    ...(openInNewTab && { target: "_blank", rel: "noopener noreferrer" }),
  };

  const content = (
    <>
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      {expanded && (
        <>
          <span className="flex-1 truncate">{label}</span>
          {openInNewTab && (
            <>
              <ExternalLink
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 text-neutral-400"
              />
              <span className="sr-only">(opens in a new tab)</span>
            </>
          )}
        </>
      )}
    </>
  );

  return (
    <>
      {nativeAnchor ? (
        <a {...linkProps}>{content}</a>
      ) : (
        <Link {...linkProps}>{content}</Link>
      )}

      {coords && <RailTooltip coords={coords} message={label} />}
    </>
  );
};

export default DashboardSidebar;
