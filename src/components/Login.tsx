"use client";

import { useState } from "react";
import axios from "axios";
import { Lock, Mail, Wallet } from "lucide-react";
import { loginUser, registerUser } from "../api";

interface LoginProps {
  onLoginSuccess: () => void;
}

export function Login({ onLoginSuccess }: LoginProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "register") {
        await registerUser({ email, password });
      } else {
        await loginUser({ email, password });
      }
      onLoginSuccess();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.error) {
        setError(String(err.response.data.error));
      } else {
        setError(
          mode === "register"
            ? "Could not create account"
            : "Invalid email or password",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col justify-center bg-background text-foreground px-4 py-8 lg:items-center">
      <div className="w-full lg:max-w-sm lg:rounded-lg lg:bg-card lg:text-card-foreground lg:border lg:border-border lg:shadow-sm lg:p-6 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-primary">
            <Wallet className="size-5" />
            <span className="text-xs font-medium uppercase tracking-wider">
              Budget Predictor
            </span>
          </div>
          <h1 className="text-lg font-bold text-balance">
            {mode === "register"
              ? "Create your budget account"
              : "Sign in to your budget workbook"}
          </h1>
          <p className="text-xs text-muted-foreground">
            Track Nepali monthly budgets, bank balances, and expense forecasts.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs text-muted-foreground mb-1"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 lg:h-9 pl-9 pr-3 rounded-md bg-background border border-input text-base lg:text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs text-muted-foreground mb-1"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type="password"
                required
                minLength={mode === "register" ? 6 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register" ? "At least 6 characters" : "••••••••"
                }
                className="w-full h-11 lg:h-9 pl-9 pr-3 rounded-md bg-background border border-input text-base lg:text-sm"
              />
            </div>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 lg:h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
          >
            {loading
              ? mode === "register"
                ? "Creating account..."
                : "Signing in..."
              : mode === "register"
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>

        <div className="pt-2 border-t border-border text-center">
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "login" ? "register" : "login"));
              setError("");
            }}
            className="text-xs font-medium text-primary hover:opacity-80 cursor-pointer"
          >
            {mode === "register"
              ? "Already have an account? Sign in"
              : "Need an account? Create one"}
          </button>
        </div>
      </div>
    </div>
  );
}
