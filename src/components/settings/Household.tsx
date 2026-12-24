"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, X } from "lucide-react";
import {
  addHouseholdMember,
  errorMessage,
  getHousehold,
  getHouseholdActivity,
  removeHouseholdMember,
  setActiveWorkspace,
} from "../../api";
import { formatMoney } from "../../lib/currency";

/** Share this budget with another account and see who spent what this month. */
export function Household() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["household"], queryFn: getHousehold, retry: false });
  const { data: activity } = useQuery({
    queryKey: ["household-activity"],
    queryFn: getHouseholdActivity,
    retry: false,
  });
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ["household"] });
      after?.();
    } catch (e) {
      setError(errorMessage(e, "Could not complete that."));
    } finally {
      setBusy(false);
    }
  };

  const leave = () =>
    run(
      () => removeHouseholdMember(data!.you.user_id),
      () => {
        setActiveWorkspace("");
        window.location.reload();
      },
    );

  return (
    <div className="pt-6 mt-2 border-t border-border space-y-3">
      <h3 className="text-base font-bold text-foreground flex items-center gap-2">
        <Users className="size-4" aria-hidden /> Household
      </h3>
      {isLoading ? (
        <div className="h-10 rounded-md bg-muted animate-pulse" />
      ) : isError || !data ? (
        <p className="text-xs text-destructive">Could not load the household. Is the API updated and running?</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {data.is_owner
              ? "Add someone who already has an account. They can add and edit entries in this budget, but cannot restore backups or change your settings."
              : `You are working in ${data.owner.email}'s budget.`}
          </p>
          {data.is_owner && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!email.trim()) return;
                void run(() => addHouseholdMember(email.trim()), () => setEmail(""));
              }}
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="their@email.com"
                aria-label="Email of the person to add"
                className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-primary px-4 h-11 lg:h-9 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                Add
              </button>
            </form>
          )}
          {data.members.length > 0 && (
            <ul className="divide-y divide-border rounded-md border border-border">
              {data.members.map((m) => (
                <li key={m.user_id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{m.email}</span>
                  {data.is_owner && (
                    <button
                      type="button"
                      aria-label={`Remove ${m.email}`}
                      disabled={busy}
                      onClick={() => run(() => removeHouseholdMember(m.user_id))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!data.is_owner && (
            <button type="button" disabled={busy} onClick={leave} className="text-sm text-destructive hover:underline">
              Leave this budget
            </button>
          )}
          {activity && activity.people.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-foreground">Who spent what this month</h4>
              {activity.people.map((p) => (
                <div key={p.user_id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex justify-between font-medium">
                    <span>{p.email}</span>
                    <span>
                      Spent {formatMoney(p.spent, "NPR")}
                      {p.saved !== 0 && ` · Saved ${formatMoney(p.saved, "NPR")}`}
                    </span>
                  </div>
                  <ul className="mt-1 text-xs text-muted-foreground">
                    {p.lines.map((l) => (
                      <li key={l.category + l.bucket} className="flex justify-between">
                        <span>{l.category}</span>
                        <span>{formatMoney(l.amount, "NPR")}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
        </>
      )}
    </div>
  );
}
