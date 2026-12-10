"use client";

import { useEffect, useState } from "react";
import ClientPortal from "@/components/Modules/ClientPortal";
import IssuePriorityFormatter from "@/components/Modules/IssuesData/IssuePriorityFormatter";
import { IssueValueTypes } from "@/lib/assets";

// Room the tooltip needs above the badge before it flips below instead
const TOOLTIP_ROOM = 44;

type Placement = { top: number; left: number; below: boolean };

// An issue type's default priority as an icon-only badge, named in a tooltip
// on hover and on tap/focus (phones have no hover). The tooltip is portaled
// with fixed positioning so the admin panel's scroller can't clip it.
const DefaultPriorityBadge = ({ priority }: { priority: IssueValueTypes }) => {
  const [placement, setPlacement] = useState<Placement | null>(null);
  const label = `Default priority: ${priority}`;

  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const below = rect.top < TOOLTIP_ROOM;
    setPlacement({
      top: below ? rect.bottom : rect.top,
      left: rect.left + rect.width / 2,
      below,
    });
  };
  const hide = () => setPlacement(null);

  // Fixed in place, so it would drift from the badge once anything scrolls
  useEffect(() => {
    if (!placement) return;
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [placement]);

  return (
    <span
      tabIndex={0}
      aria-label={label}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      className="inline-flex shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <IssuePriorityFormatter
        priority={priority}
        showText={false}
        nativeTitle={false}
      />

      {placement && (
        <ClientPortal>
          <div
            role="tooltip"
            style={{ top: placement.top, left: placement.left }}
            className={`pointer-events-none fixed z-9999 -translate-x-1/2 ${
              placement.below ? "mt-2" : "-mt-2 -translate-y-full"
            }`}
          >
            <div className="relative rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg dark:bg-white dark:text-neutral-900">
              {label}
              {/* Tail pointing at the badge */}
              <div
                className={`absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-sm bg-neutral-900 dark:bg-white ${
                  placement.below ? "-top-1" : "-bottom-1"
                }`}
              />
            </div>
          </div>
        </ClientPortal>
      )}
    </span>
  );
};

export default DefaultPriorityBadge;
