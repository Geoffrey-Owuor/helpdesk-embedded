"use client";

import { fetchIssues } from "@/queries/fetchIssues";
import { IssueValueTypes } from "@/lib/assets";
import { useQuery } from "@tanstack/react-query";
import { useSearchStore } from "@/store/useSearchStore";
import { useRouter } from "next/navigation";
import { useState, useMemo, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { dateFormatter } from "@/lib/assets";
import { dynamicCircleColor } from "./Notifications/NotificationModal";
import { Search, ArrowRight, Loader2, CircleDot, X } from "lucide-react";

type SearchAreaProps = {
  closeBar: () => void;
  // Rendered between the search input and the results (MiddleBar's quick navigation)
  children?: ReactNode;
};

const SearchArea = ({ closeBar, children }: SearchAreaProps) => {
  const router = useRouter();
  const pathname = usePathname();

  // Local States
  const [searchQuery, setSearchQuery] = useState("");

  // Global stores
  const agentAdminFilter = useSearchStore((state) => state.agentAdminFilter);
  const superAdminFilter = useSearchStore((state) => state.superAdminFilter);

  // Global search only scans the first page of results (sorted newest-first)
  // rather than the whole dataset - a quick-jump tool, not the main search.
  const { data, isLoading: recordsLoading } = useQuery({
    queryKey: [
      "issuesDashboardData",
      superAdminFilter,
      agentAdminFilter,
      null,
      1,
      100,
    ],
    queryFn: () =>
      fetchIssues(null, 1, 100, { agentAdminFilter, superAdminFilter }),
  });

  const recordsData = useMemo(() => data?.rows ?? [], [data]);

  // --- Search Filtering Logic ---
  // Memoized so it only recalculates when the query or active dataset changes
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];

    const lowerQuery = searchQuery.toLowerCase();

    return recordsData.filter((record) => {
      const titleMatch = record.issue_title
        ?.toString()
        .toLowerCase()
        .includes(lowerQuery);
      const descMatch = record.issue_description
        ?.toString()
        .toLowerCase()
        .includes(lowerQuery);
      const refMatch = record.issue_reference_id
        ?.toString()
        .toLowerCase()
        .includes(lowerQuery);
      const statusMatch = record.issue_status
        ?.toString()
        .toLowerCase()
        .includes(lowerQuery);
      const priorityMatch = record.issue_priority
        ?.toString()
        .toLowerCase()
        .includes(lowerQuery);

      return (
        titleMatch || descMatch || refMatch || statusMatch || priorityMatch
      );
    });
  }, [searchQuery, recordsData]);

  // --- Routing Handler ---
  const handleIssueRoute = (record: Record<string, IssueValueTypes>) => {
    closeBar();

    const route = `/dashboard/${record.issue_uuid}`;

    if (pathname === route) return;

    router.push(route);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ── SEARCH INPUT ── (bar height, icon where the bar's is, so the bar
          reads as turning into this input when the panel opens over it) */}
      <div className="relative flex h-10 shrink-0 items-center border-b border-neutral-100 dark:border-neutral-800">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 h-4.5 w-4.5 text-neutral-400 dark:text-neutral-500"
        />
        {/* Not disabled while records load: the results area shows the
            loading state, and focus has to land here when the panel opens */}
        <input
          type="text"
          autoFocus
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search issues..."
          aria-label="Search issues"
          className="h-full w-full bg-transparent pr-12 pl-10 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-white dark:placeholder:text-neutral-500"
        />

        {!searchQuery.trim() && (
          <kbd className="pointer-events-none absolute right-3 rounded-md border border-neutral-300 px-1 py-0.5 text-xs font-semibold text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
            ESC
          </kbd>
        )}
        {searchQuery.trim() && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
            className="absolute right-3 rounded-full p-1 text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-800"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Quick navigation, between the input and the results */}
      {children}

      {/* ── RESULTS (Scrollable) ── */}
      {/* Inset matches the rounded-xl search panel it ends at */}
      <div className="small-scrollbar min-h-0 flex-1 overflow-y-auto p-4 [--scrollbar-inset:0.75rem]">
        {/* State 1: Data is currently loading */}
        {searchQuery.trim() && recordsLoading ? (
          <div className="flex h-32 flex-col items-center justify-center gap-3 text-neutral-400">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="text-xs">Fetching records...</span>
          </div>
        ) : /* State 2: No search query (Show Default Suggestions) */
        !searchQuery.trim() ? (
          <div className="space-y-4">
            <h4 className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">
              Quick Search
            </h4>
            <div className="flex flex-col gap-1">
              {/* TODO: Replace these placeholder queries with actual recent searches from localStorage or just hardcode some helpful hints */}
              {[
                "open",
                "resolved",
                "closed",
                "Critical",
                "High",
                "Medium",
                "Low",
              ].map((hint) => (
                <button
                  key={hint}
                  onClick={() => setSearchQuery(hint)}
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-neutral-600 transition-colors hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800/50"
                >
                  <Search size={14} className="opacity-50" />
                  <span>{hint}</span>
                </button>
              ))}
            </div>
          </div>
        ) : /* State 3: Search Query Entered but No Results Found */
        searchResults.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center gap-2 text-center text-neutral-500 dark:text-neutral-400">
            <Search className="mb-2 h-8 w-8 opacity-20" />
            <p className="text-sm font-medium">
              No results found for &quot;{searchQuery}&quot;
            </p>
            <p className="text-xs opacity-70">
              Try adjusting your keywords or switching the filter pill above.
            </p>
          </div>
        ) : (
          /* State 4: Search Results Found */
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">
                Search Results
              </h4>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                {searchResults.length}{" "}
                {searchResults.length === 1 ? "result" : "results"}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {searchResults.map((record) => (
                <button
                  key={record.issue_uuid}
                  onClick={() => handleIssueRoute(record)}
                  className="group flex cursor-pointer flex-col items-start gap-1 rounded-xl border border-transparent p-3 text-left transition-all hover:border-neutral-200 hover:bg-neutral-50 dark:hover:border-neutral-800 dark:hover:bg-neutral-900/50"
                >
                  <div className="flex w-full items-start justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <CircleDot
                        size={14}
                        className={`shrink-0 ${dynamicCircleColor[record.issue_status]}`}
                      />
                      {/* Truncated Title */}
                      <span className="line-clamp-1 text-sm font-semibold wrap-anywhere text-neutral-900 dark:text-neutral-100">
                        {record.issue_title || "Untitled"}
                      </span>
                    </div>
                    <ArrowRight
                      size={14}
                      className="shrink-0 text-neutral-300 opacity-0 transition-all group-hover:-translate-x-1 group-hover:opacity-100 dark:text-neutral-600"
                    />
                  </div>

                  {/* Line-clamped description */}
                  <p className="line-clamp-1 pl-6 text-xs leading-relaxed wrap-anywhere text-neutral-500 dark:text-neutral-400">
                    {record.issue_description || "No description provided."}
                  </p>

                  {/* Meta Information */}
                  <div className="mt-1 flex flex-wrap items-center gap-1 pl-6 text-[10px] text-neutral-400 dark:text-neutral-500">
                    <span className="font-medium">
                      {record.issue_reference_id}
                    </span>
                    <span>·</span>
                    <span>{dateFormatter(record.issue_created_at)}</span>
                    <span>·</span>
                    <span>{record.issue_submitter_name}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchArea;
