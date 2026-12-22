"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IconSidebar } from "./icons";
import { VloeibaarGlas } from "./vloeibaar-glas";

const KEY = "dalfon-sidebar-collapsed";

/**
 * Raamwerk met de zijbalk (260px, inklapbaar tot 72px met alleen iconen).
 * Op een tablet is de zijbalk altijd een icoonbalk, op gsm verdwijnt hij (onderbalk).
 * De keuze blijft per toestel bewaard.
 */
export function ShellFrame({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      // Eenmalig de bewaarde keuze inlezen na het laden (localStorage bestaat niet op de server).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(KEY) === "1") setCollapsed(true);
    } catch {}
  }, []);

  function toggle() {
    setCollapsed((c) => {
      try {
        localStorage.setItem(KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  }

  return (
    <div className="shell min-h-dvh" data-collapsed={collapsed ? "true" : "false"}>
      <VloeibaarGlas />
      <aside className="shell-side sticky top-0 hidden h-dvh flex-col border-r border-line bg-shell px-3.5 pb-3.5 pt-5 md:flex">
        {sidebar}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Zijbalk uitklappen" : "Zijbalk inklappen"}
          aria-expanded={!collapsed}
          title={collapsed ? "Uitklappen" : "Inklappen"}
          className="shell-collapse press absolute -right-3.5 top-[78px] z-10 hidden h-7 w-7 items-center justify-center rounded-full border border-line-strong bg-shell text-faint hover:border-accent hover:text-text lg:flex"
        >
          <IconSidebar width={16} height={16} />
        </button>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
