import { create } from "zustand";

import {
  resolveIdentity,
  switchIdentity,
} from "@/core/auth/auth-service";
import {
  createDemoIdentity,
  getStoredDemoRole,
  isDemoSessionEnabled,
  setStoredDemoRole,
  type DemoRole,
} from "@/core/auth/demo-session";
import type { RequestIdentity } from "@zhiqiran/auth/types";

import { fetchSkillCatalog } from "@/core/skill/api";
import { fallbackSkillCatalog } from "@/core/skill/catalog";
import type { SkillCategory, SkillLaunchResult, SkillManifest } from "@/core/skill/types";

type AuthStatus = "idle" | "loading" | "ready";
type SkillFilter = "all" | SkillCategory;

interface AppStoreState {
  authStatus: AuthStatus;
  identity: RequestIdentity;
  demoRole: DemoRole;
  availableSkills: readonly SkillManifest[];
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
  availableSkills: fallbackSkillCatalog,
  sidebarOpen: true,
  selectedSkillId: fallbackSkillCatalog[0]?.id ?? null,
  skillFilter: "all",
  latestLaunchResult: {
    status: "idle",
  },
  async initializeSession() {
    set({ authStatus: "loading" });
    const [identity, availableSkills] = await Promise.all([
      resolveIdentity(),
      fetchSkillCatalog().catch(() => fallbackSkillCatalog),
    ]);
    const currentSelectedSkillId = useAppStore.getState().selectedSkillId;
    set({
      identity,
      demoRole: identity.authProvider === "demo" ? getStoredDemoRole() : "guest",
      availableSkills,
      selectedSkillId:
        availableSkills.some((item) => item.id === currentSelectedSkillId)
          ? currentSelectedSkillId
          : availableSkills[0]?.id ?? null,
      authStatus: "ready",
    });
  },
  async setDemoRole(role) {
    if (!isDemoSessionEnabled()) {
      const identity = await resolveIdentity();
      set({
        identity,
        demoRole: "guest",
        authStatus: "ready",
      });
      return;
    }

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
