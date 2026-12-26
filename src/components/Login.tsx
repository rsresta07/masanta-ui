"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useQuery } from "@tanstack/react-query";
import { Logo } from "./Logo";
import { errorMessage, getGoogleClientId, loginWithGoogle } from "../api";

interface GoogleId {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";

export function Login({ onLoginSuccess }: { onLoginSuccess: () => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const done = useRef(onLoginSuccess);
  const [ready, setReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState("");

  const {
    data: clientId,
    isLoading,
    error: configError,
    refetch,
  } = useQuery({ queryKey: ["google-client-id"], queryFn: getGoogleClientId, retry: 2 });

  useEffect(() => {
    done.current = onLoginSuccess;
  }, [onLoginSuccess]);

  useEffect(() => {
    const id = window.google?.accounts?.id;
    if (!ready || !clientId || !id || !holder.current) return;
    id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        if (!credential) return;
        setError("");
        setSigningIn(true);
        try {
          await loginWithGoogle(credential);
          done.current();
        } catch (e) {
          setError(errorMessage(e, "Google sign-in did not work. Please try again."));
          setSigningIn(false);
        }
      },
    });
    holder.current.replaceChildren();
    id.renderButton(holder.current, {
      theme: document.documentElement.classList.contains("dark") ? "filled_black" : "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      width: Math.min(320, holder.current.clientWidth || 320),
    });
  }, [ready, clientId]);

  return (
    <main className="min-h-dvh flex flex-col justify-center bg-background text-foreground px-6 py-10">
      <div className="w-full max-w-sm mx-auto space-y-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Logo className="h-6 w-7" />
            <span className="text-base font-bold">Masanta</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-balance">
            Know what next month will cost.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Keep a simple budget by Nepali or English month and see what you will likely spend, and what is
            safe to spend today.
          </p>
        </div>

        <div className="space-y-3">
          {clientId && (
            <Script
              src={GOOGLE_SCRIPT}
              onReady={() => setReady(true)}
              onError={() => setError("Could not load Google sign-in. Check your connection, then reload.")}
            />
          )}

          {isLoading ? (
            <div className="space-y-2">
              <div className="h-11 rounded-md bg-muted animate-pulse" />
              <p className="text-xs text-muted-foreground">
                Waking the server. The first visit can take up to a minute.
              </p>
            </div>
          ) : configError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">
                {errorMessage(configError, "Cannot reach the server.")}
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="h-11 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : !clientId ? (
            <div role="alert" className="space-y-2 text-sm">
              <p className="font-medium">Google sign-in is not set up yet.</p>
              <p className="text-muted-foreground leading-relaxed">
                Add <code className="text-foreground">GOOGLE_CLIENT_ID</code> to the API&apos;s{" "}
                <code className="text-foreground">.env</code> file and restart the API. The steps are
                in the API&apos;s docs/deploy.md.
              </p>
            </div>
          ) : (
            <>
              <div
                ref={holder}
                className={`min-h-11 ${signingIn ? "opacity-50 pointer-events-none" : ""}`}
              />
              {signingIn && <p className="text-sm text-muted-foreground">Signing you in...</p>}
              <p className="text-xs text-muted-foreground">
                New here? The same button creates your account. We only get your name, email and
                photo from Google.
              </p>
            </>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
