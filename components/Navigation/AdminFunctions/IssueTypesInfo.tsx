"use client";

import {
  Bug,
  Mail,
  Info,
  UserRound,
  UserRoundPen,
  BugPlay,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import EditIssueTypeInfo from "./EditIssueTypeInfo";
import { arrayReducer } from "@/utils/ArrayReducer";
import IssueTypesInfoSkeleton from "@/components/Skeletons/IssueTypesInfoSkeleton";

import AddIssueType from "./AddIssueType";
import { useConfirmStore } from "@/store/useConfirmStore";
import { useAlertStore } from "@/store/useAlertStore";
import { useOverlayStore } from "@/store/useOverlayStore";
import apiClient from "@/lib/AxiosClient";
import { getApiErrorMessage } from "@/utils/AxiosErrorHelper";
import IssuePriorityFormatter from "@/components/Modules/IssuesData/IssuePriorityFormatter";
import { AgentsInfoProps } from "./AgentsInfo";
import SearchInput from "@/components/Modules/SuperAdmin/SearchInput";
import { indicatorIconCircle } from "@/lib/indicatorStyles";

const IssueTypesInfo = ({
  loading,
  agentsFlatInfo,
  refetchAgentsInfo,
}: AgentsInfoProps) => {
  // Tracking the id of the active edit section
  const [activeEditId, setActiveEditId] = useState<string | null>(null);

  // State for showing the AddIssueType Modal
  const [showAddIssueModal, setShowAddIssueModal] = useState(false);

  // State for the search query
  const [searchValue, setSearchValue] = useState("");

  // state stores
  const triggerAlert = useAlertStore((state) => state.triggerAlert);
  const triggerDialog = useConfirmStore((state) => state.triggerDialog);
  const hideDialog = useConfirmStore((state) => state.hideDialog);
  const showOverlay = useOverlayStore((state) => state.showOverlay);
  const hideOverlay = useOverlayStore((state) => state.hideOverlay);

  const handleToggleEdit = (id: string) => {
    // If clicking the same one, close it, otherwise open a new one
    setActiveEditId((prev) => (prev === id ? null : id));
  };

  // Group the flattened array
  const agentsInfo = arrayReducer(agentsFlatInfo);

  // Get the agent names array from agentsInfo
  const agentNames = agentsInfo.map((agentInfo) => ({
    agentName: agentInfo.name,
    agentEmail: agentInfo.email,
  }));

  // Filtering issue types by short name or long name
  const filteredAgentsFlatInfo = useMemo(() => {
    if (!searchValue) return agentsFlatInfo;
    const lowSearch = searchValue.toLowerCase();
    return agentsFlatInfo.filter(
      (item) =>
        item.issue_type.toLowerCase().includes(lowSearch) ||
        item.long_name.toLowerCase().includes(lowSearch),
    );
  }, [searchValue, agentsFlatInfo]);

  // Handling issue deletion confirmation
  const handleConfirmIssueDeletion = (issueType: string) => {
    // Show Confirmation Dialog
    triggerDialog({
      title: "Delete Issue Type",
      description: `Confirm deletion of issue: ${issueType}`,
      onConfirm: () => handleIssueDeletion(issueType),
    });
  };

  // Handling the issue deletion
  const handleIssueDeletion = async (issueType: string) => {
    // Hide the dialogue
    hideDialog();

    // Check if issue type is provided
    if (!issueType) {
      triggerAlert("error", "Selected action has no selected issue type");
    }

    // Show the promise overlay
    showOverlay("Deleting");

    // Api call
    try {
      const response = await apiClient.delete("/delete-issuetype", {
        data: { issueType: issueType },
      });

      // hide overlay
      hideOverlay();

      // Refetch agents data
      await refetchAgentsInfo();

      // Trigger alert on success
      triggerAlert("success", response.data.message);
    } catch (error) {
      hideOverlay();
      const apiError = getApiErrorMessage(error);
      // trigger alert Error
      triggerAlert("error", apiError);

      // Log the error
      console.error("Error while deleting issue type:", apiError);
    }
  };

  // The query starts with an empty list, so check loading before the empty state
  if (loading) return <IssueTypesInfoSkeleton />;

  if (agentsFlatInfo.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 py-12 text-neutral-500 dark:border-neutral-800">
        <Info className="mb-2 opacity-20" size={32} />
        <p className="text-sm">No issue types have been mapped yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          Issue Types
        </h4>
        <p className="text-xs text-neutral-500">
          Overview of specific issue types and their assigned agents.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          onClick={() => setShowAddIssueModal((prev) => !prev)}
          className="flex items-center gap-1.5 rounded-xl bg-neutral-900 px-3 py-2 text-sm text-white transition-colors duration-200 hover:bg-neutral-700 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
        >
          <BugPlay className="h-4 w-4" />
          <span>Add Issue Type</span>
        </button>

        <SearchInput
          searchValue={searchValue}
          onSearch={(value) => setSearchValue(value)}
        />
      </div>

      {/* The AddIssueType Modal */}
      <AddIssueType
        showAddIssueModal={showAddIssueModal}
        setShowAddIssueModal={setShowAddIssueModal}
        refetchAgentsInfo={refetchAgentsInfo}
        agentNames={agentNames}
      />

      {filteredAgentsFlatInfo.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 py-12 text-neutral-500 dark:border-neutral-800">
          <Info className="mb-2 opacity-20" size={32} />
          <p className="text-sm">No issue types match your search.</p>
        </div>
      )}

      <div className="grid gap-3">
        {filteredAgentsFlatInfo.map((item, index) => (
          // Outer wrapper div
          <div
            key={`${item.issue_type}-${index}`}
            className="flex flex-col gap-4"
          >
            {/* The major card containing issue type information */}
            <div
              className={`group flex flex-wrap justify-between gap-4 rounded-xl border p-4 transition-all duration-200 ${
                activeEditId === item.issue_type
                  ? "border-blue-500 bg-blue-50/30 shadow-md dark:border-blue-500/50 dark:bg-blue-900/10"
                  : "border-neutral-200 bg-white hover:border-neutral-300 hover:shadow-sm dark:border-neutral-800 dark:bg-neutral-900/40 dark:hover:border-neutral-700"
              }`}
            >
              {/* Left Section: Issue Type And Agent Info */}
              <div className="flex flex-col gap-4">
                {/* Issue Type */}
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-neutral-100 p-2 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                    <Bug className="transition-colors group-hover:text-red-500" />
                  </div>
                  <div className="flex flex-col">
                    {/* Priority pill sits on the long name's line, not centred on both lines */}
                    <div className="flex items-center gap-2">
                      <h5 className="max-w-22.5 truncate text-sm font-semibold text-neutral-900 sm:max-w-none dark:text-neutral-100">
                        {item.long_name}
                      </h5>
                      {/* Hover, or tap/focus on touch screens, names the default priority */}
                      <span
                        tabIndex={0}
                        aria-label={`Default priority: ${item.issue_priority}`}
                        className="group/priority relative inline-flex shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <IssuePriorityFormatter
                          priority={item.issue_priority}
                          showText={false}
                          nativeTitle={false}
                        />
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute -top-9 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover/priority:-translate-y-1 group-hover/priority:opacity-100 group-focus/priority:-translate-y-1 group-focus/priority:opacity-100 dark:bg-white dark:text-neutral-900"
                        >
                          Default priority: {item.issue_priority}
                          {/* Tooltip Tail/Arrow */}
                          <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-sm bg-neutral-900 dark:bg-white" />
                        </span>
                      </span>
                    </div>
                    {item.long_name !== item.issue_type && (
                      <span className="text-[10px] text-neutral-500">
                        {item.issue_type}
                      </span>
                    )}
                  </div>
                </div>

                {/* Agent info */}
                <div className="flex items-center gap-3">
                  <div className={indicatorIconCircle}>
                    <UserRound size={14} />
                  </div>
                  <div className="flex flex-col">
                    <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      {item.agent_name}
                    </p>
                    <div className="flex items-center justify-end gap-1 text-[10px] text-neutral-500">
                      <Mail size={10} />
                      <span>{item.agent_email}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Section: Edit button - Visible on hover */}
              <div className="flex gap-2">
                <button
                  onClick={() => handleToggleEdit(item.issue_type)}
                  disabled={item.issue_type === "No Issues Assigned"}
                  className={`${activeEditId === item.issue_type ? "inline-flex" : "inline-flex md:hidden md:hover:inline-flex"} h-8 w-8 items-center justify-center rounded-full bg-neutral-200 group-hover:inline-flex hover:bg-neutral-300 disabled:opacity-50 dark:bg-neutral-900 dark:hover:bg-neutral-800`}
                >
                  <UserRoundPen className="h-3 w-3 sm:h-4 sm:w-4" />
                </button>
                <button
                  disabled={item.issue_type === "No Issues Assigned"}
                  onClick={() => handleConfirmIssueDeletion(item.issue_type)}
                  className={`${activeEditId === item.issue_type ? "inline-flex" : "inline-flex md:hidden md:hover:inline-flex"} h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-600 group-hover:inline-flex hover:bg-red-100 hover:text-red-700 disabled:opacity-50 dark:bg-red-500/20 dark:text-red-300 dark:hover:bg-red-500/30 dark:hover:text-red-400`}
                >
                  <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                </button>
              </div>
            </div>

            {/* The edit issueType info div */}
            {activeEditId === item.issue_type && (
              <EditIssueTypeInfo
                agentEmail={item.agent_email}
                issueType={item.issue_type}
                longName={item.long_name}
                issuePriority={item.issue_priority}
                refetchAgentsInfo={refetchAgentsInfo}
                agentNames={agentNames}
                setActiveEditId={setActiveEditId}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default IssueTypesInfo;
