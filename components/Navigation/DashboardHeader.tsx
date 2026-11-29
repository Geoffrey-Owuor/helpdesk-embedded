"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, Menu, ChevronLeft } from "lucide-react";
import { useUser } from "@/contexts/UserContext";
import { abbreviateUserName } from "@/lib/assets";
import UserInfoCard from "../Modules/UserInfoCard";
import ThemeToggle from "../Themes/ThemeToggle";
import Notifications from "./Notifications/Notifications";
import PinnedIssuesButton from "../Modules/PinnedIssues/PinnedIssuesButton";
import MiddleBar from "./MiddleBar";
import NewsButton from "../Modules/News/NewsButton";
import { useSidebarToggleStore } from "@/store/useSidebarToggleStore";
import {
  SidebarCollapsedIcon,
  SidebarExpandedIcon,
} from "./SidebarToggleIcons";
import { useDashboardModalsStore } from "@/store/useDashboardModalsStore";

// One responsive topbar for desktop and mobile, rendered as the first row of the content panel
const DashboardHeader = () => {
  const { username } = useUser();
  const router = useRouter();

  const sidebarExpanded = useSidebarToggleStore(
    (state) => state.sidebarExpanded,
  );
  const setSidebarExpanded = useSidebarToggleStore(
    (state) => state.setSidebarExpanded,
  );
  const setShowMobileSidebar = useSidebarToggleStore(
    (state) => state.setShowMobileSidebar,
  );
  const setIsUserSettingsOpen = useDashboardModalsStore(
    (state) => state.setIsUserSettingsOpen,
  );

  const [isUserCardOpen, setIsUserCardOpen] = useState(false);

  const userDivRef = useRef<HTMLDivElement>(null);

  // --- Keyboard Shortcut Listener ---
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

      if (e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        setSidebarExpanded(!sidebarExpanded);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarExpanded, setSidebarExpanded]);

  return (
    <header className="custom:gap-4 custom:border custom:px-4 relative z-1 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-[#eceef1] bg-white px-2 dark:border-neutral-900 dark:bg-black">
      <div className="flex items-center gap-2.5">
        {/* Mobile: open the overlay sidebar */}
        <button
          onClick={() => setShowMobileSidebar(true)}
          className="custom:hidden rounded-full p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Desktop: expand / collapse the sidebar. It resizes instantly, so the
            button jumps with it; transition-none stops its hover background
            fading in or out at the new spot. */}
        <button
          type="button"
          onClick={() => setSidebarExpanded(!sidebarExpanded)}
          className="group custom:inline-flex relative hidden rounded-full p-1.5 text-neutral-600 transition-none hover:bg-neutral-200 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={sidebarExpanded}
          aria-keyshortcuts="Shift+S"
        >
          {sidebarExpanded ? <SidebarExpandedIcon /> : <SidebarCollapsedIcon />}

          {/* ── TOOLTIP ── */}
          {/* Opens below, so it doesn't cover the back button beside it, and
              lines up with the button's left edge so the panel can't clip it */}
          <div className="pointer-events-none absolute top-full left-0 z-50 mt-3 -translate-y-1 opacity-0 transition-all duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
            <div className="relative flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg dark:bg-white dark:text-neutral-900">
              <Keyboard
                size={14}
                className="shrink-0 text-neutral-400 dark:text-neutral-500"
              />
              <span>
                {sidebarExpanded ? "Collapse" : "Expand"} · Shift + S
              </span>

              {/* Tooltip Tail/Arrow pointing up, under the button's centre */}
              <div className="absolute -top-1 left-3 h-2.5 w-2.5 rotate-45 rounded-sm bg-neutral-900 dark:bg-white" />
            </div>
          </div>
        </button>

        {/* Desktop: back */}
        <button
          type="button"
          onClick={() => router.back()}
          className="group custom:inline-flex relative hidden rounded-full p-1 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          aria-label="Go back"
          aria-keyshortcuts="Control+ArrowLeft"
        >
          <ChevronLeft className="h-5 w-5" />

          {/* ── TOOLTIP ── */}
          <div className="pointer-events-none absolute top-full left-1/2 z-50 mt-3 -translate-x-1/2 -translate-y-1 opacity-0 transition-all duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
            <div className="relative flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg dark:bg-white dark:text-neutral-900">
              <Keyboard
                size={14}
                className="shrink-0 text-neutral-400 dark:text-neutral-500"
              />
              <span>Back · Ctrl + ←</span>

              {/* Tooltip Tail/Arrow pointing up */}
              <div className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-sm bg-neutral-900 dark:bg-white" />
            </div>
          </div>
        </button>
      </div>

      {/* Middle: search / quick navigation (desktop) */}
      <div className="custom:flex hidden min-w-0 flex-1 justify-center">
        <MiddleBar />
      </div>

      {/* Right: actions & user menu */}
      <div className="custom:gap-4 flex shrink-0 items-center gap-2">
        {/* Mobile: back */}
        <button
          onClick={() => router.back()}
          className="custom:hidden rounded-full p-2 hover:bg-neutral-200 dark:hover:bg-neutral-800"
          aria-label="Go back"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <NewsButton />

        {/* On mobile the theme switch lives in the user menu */}
        <div className="custom:contents hidden">
          <ThemeToggle />
        </div>

        <PinnedIssuesButton />
        <Notifications />

        <div className="relative flex flex-col items-center" ref={userDivRef}>
          <button
            onClick={() => setIsUserCardOpen((prev) => !prev)}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-neutral-900 text-white hover:bg-neutral-700 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            aria-label="Open user menu"
            aria-haspopup="menu"
            aria-expanded={isUserCardOpen}
          >
            <span className="text-xs font-semibold">
              {abbreviateUserName(username)}
            </span>
          </button>

          <UserInfoCard
            isUserCardOpen={isUserCardOpen}
            openDownwards={true}
            openUserSettings={() => setIsUserSettingsOpen(true)}
            closeUserCard={() => setIsUserCardOpen(false)}
            triggerRef={userDivRef}
          />
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;
