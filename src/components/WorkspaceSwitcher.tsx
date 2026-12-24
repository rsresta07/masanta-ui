"use client";

import { useQuery } from "@tanstack/react-query";
import { getHousehold, getActiveWorkspace, setActiveWorkspace } from "../api";

/** Shown only when someone has shared a budget with you: pick whose budget you are working in. */
export function WorkspaceSwitcher() {
  const { data } = useQuery({ queryKey: ["household"], queryFn: getHousehold, retry: false });
  if (!data || data.workspaces.length === 0) return null;

  const active = getActiveWorkspace() || data.you.user_id;
  const choose = (id: string) => {
    setActiveWorkspace(id === data.you.user_id ? "" : id);
    window.location.reload(); // every page reloads its data for the other budget
  };

  return (
    <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-1.5 text-xs">
      <label htmlFor="workspace" className="text-muted-foreground">
        Budget
      </label>
      <select
        id="workspace"
        value={active}
        onChange={(e) => choose(e.target.value)}
        className="rounded-md border border-border bg-background px-2 py-1 text-xs"
      >
        <option value={data.you.user_id}>Mine</option>
        {data.workspaces.map((w) => (
          <option key={w.user_id} value={w.user_id}>
            {w.email}&apos;s budget
          </option>
        ))}
      </select>
    </div>
  );
}
