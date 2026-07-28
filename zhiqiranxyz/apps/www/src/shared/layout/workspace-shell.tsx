import type { ReactNode } from "react";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { SiteSidebar } from "./site-sidebar";

export function WorkspaceShell({ children }: { readonly children: ReactNode }) {
  return (
    <div className="workspace-shell">
      <SiteHeader />
      <div className="workspace-body">
        <SiteSidebar />
        <main className="workspace-content">{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}
