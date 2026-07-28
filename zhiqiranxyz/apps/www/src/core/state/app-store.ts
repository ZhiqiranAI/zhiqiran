import { create } from "zustand";

import {
  resolveIdentity,
  switchIdentity,
} from "@/core/auth/auth-service";
import {
  createDemoIdentity,
  getStoredDemoRole,
  setStoredDemoRole,
  type DemoRole,
} from "@/core/auth/demo-session";
import type { RequestIdentity } from "@zhiqiran/auth/types";

import type { SkillCategory, SkillLaunchResult } from "@/core/skill/types";

type AuthStatus = "idle" | "loading" | "ready";
type SkillFilter = "all" | SkillCategory;

interface AppStoreState {
  authStatus: AuthStatus;
  identity: RequestIdentity;
  demoRole: DemoRole;
  sidebarOpen: boolean;
  selectedSkillId: string | null;
  skillFilter: SkillFilter;
  latestLaunchResult: SkillLaunchResult;
  initializeSession: () => Promise<void>;
  setDemoRole: (role: DemoRole) => Promise<void>;
  toggleSidebar: () => void;
  closeSidebar: () => void;
  selectSkill: (skillId: string | null) => void;
  setSkillFilter: (filter: SkillFilter) => void;
  setLatestLaunchResult: (result: SkillLaunchResult) => void;
}

const initialIdentity = createDemoIdentity("guest");

export const useAppStore = create<AppStoreState>((set) => ({
  authStatus: "idle",
  identity: initialIdentity,
  demoRole: getStoredDemoRole(),
  sidebarOpen: true,
  selectedSkillId: null,
  skillFilter: "all",
  latestLaunchResult: {
    status: "idle",
  },
  async initializeSession() {
    set({ authStatus: "loading" });
    const identity = await resolveIdentity();
    set({
      identity,
      demoRole: identity.authProvider === "demo" ? getStoredDemoRole() : "guest",
      authStatus: "ready",
    });
  },
  async setDemoRole(role) {
    setStoredDemoRole(role);
    const identity = await switchIdentity(role);
    set({
      identity,
      demoRole: role,
      authStatus: "ready",
    });
  },
  toggleSidebar() {
    set((state) => ({ sidebarOpen: !state.sidebarOpen }));
  },
  closeSidebar() {
    set({ sidebarOpen: false });
  },
  selectSkill(skillId) {
    set({ selectedSkillId: skillId });
  },
  setSkillFilter(filter) {
    set({ skillFilter: filter });
  },
  setLatestLaunchResult(result) {
    set({ latestLaunchResult: result });
  },
}));
