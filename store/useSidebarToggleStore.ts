"use client";

import { createContext, useContext } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import {
  DashboardPreferences,
  PREFERENCE_COOKIES,
  writePreferenceCookie,
} from "@/lib/DashboardPreferences";

type SidebarToggleProps = {
  // Desktop sidebar: labelled (true) or collapsed to the icon rail (false)
  sidebarExpanded: boolean;
  setSidebarExpanded: (expanded: boolean) => void;
  showMobileSidebar: boolean;
  setShowMobileSidebar: (status: boolean) => void;
};

// Seeded per request from the sidebar cookie so the server renders the sidebar
// the way the user left it (see StoreProviders)
export const createSidebarToggleStore = (preferences: DashboardPreferences) =>
  createStore<SidebarToggleProps>()((set) => ({
    sidebarExpanded: preferences.sidebarExpanded,
    setSidebarExpanded: (expanded) => {
      set({ sidebarExpanded: expanded });
      writePreferenceCookie(PREFERENCE_COOKIES.sidebarExpanded, expanded);
    },
    // Only the desktop sidebar preference is remembered; the mobile overlay always starts closed
    showMobileSidebar: false,
    setShowMobileSidebar: (status) => set({ showMobileSidebar: status }),
  }));

export const SidebarToggleStoreContext =
  createContext<StoreApi<SidebarToggleProps> | null>(null);

export const useSidebarToggleStore = <T>(
  selector: (state: SidebarToggleProps) => T,
): T => {
  const store = useContext(SidebarToggleStoreContext);
  if (!store) {
    throw new Error("useSidebarToggleStore must be used within StoreProviders");
  }
  return useStore(store, selector);
};
