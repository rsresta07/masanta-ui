"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import {
  downloadBackupFile,
  errorMessage,
  getBackupSettings,
  runBackupNow,
  setBackupEnabled,
} from "../../api";

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function kb(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
}

/** Weekly automatic backups kept on the server, with a switch that only affects this account. */
export function AutoBackup() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["backup-settings"],
    queryFn: getBackupSettings,
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ["backup-settings"] });
    } catch (e) {
      setError(errorMessage(e, "Could not complete that."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pt-6 mt-2 border-t border-border space-y-3">
      <h3 className="text-base font-bold text-foreground">Automatic backups</h3>
      <p className="text-sm text-muted-foreground">
        A full backup is saved on the server about once a week, and the latest eight are kept.
        Turn it off here if you do not want it; that only affects your account.
      </p>
      {isLoading ? (
        <div className="h-10 rounded-md bg-muted animate-pulse" />
      ) : isError || !data ? (
        <p className="text-xs text-destructive">Could not load backup settings. Is the API updated and running?</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={data.enabled}
              disabled={busy}
              onClick={() => apply(() => setBackupEnabled(!data.enabled))}
              className="h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              {data.enabled ? "Turn off automatic backups" : "Turn on automatic backups"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => apply(runBackupNow)}
              className="h-11 lg:h-9 px-4 rounded-full bg-secondary text-secondary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              {busy ? "Working..." : "Back up now"}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            {data.enabled ? "On." : "Off: no automatic backups will be made."}{" "}
            {data.last_backup_at ? `Last backup ${when(data.last_backup_at)}.` : "No backup yet."}
          </p>
          {data.files.length > 0 && (
            <ul className="divide-y divide-border text-sm">
              {data.files.map((f) => (
                <li key={f.name} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-foreground">{when(f.created)}</span>
                    <span className="text-xs text-muted-foreground font-mono tabular-nums">{kb(f.size)}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Download backup from ${when(f.created)}`}
                    onClick={() => apply(() => downloadBackupFile(f.name))}
                    className="flex items-center justify-center min-h-9 min-w-9 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                  >
                    <Download className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
