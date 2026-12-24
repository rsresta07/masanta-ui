import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · Budget Predictor" };

/** Works signed in or not, so it does not use AppShell. */
export default function NotFound() {
  const link = "flex items-center justify-center h-12 px-6 rounded-full text-sm font-bold transition hover:opacity-90 active:scale-95";
  return (
    <main className="page-in flex-1 min-h-dvh flex flex-col items-center justify-center gap-6 px-6 text-center">
      <p aria-hidden className="text-7xl font-bold tracking-tight text-primary">
        404
      </p>
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-balance">This page doesn&apos;t exist</h1>
        <p className="text-sm text-muted-foreground">The link may be old or mistyped. Your data is safe.</p>
      </div>
      <div className="w-full max-w-xs grid gap-3">
        <Link href="/" className={`${link} bg-primary text-primary-foreground`}>
          Go to Home
        </Link>
        <Link href="/transactions" className={`${link} bg-secondary text-secondary-foreground`}>
          See transactions
        </Link>
      </div>
    </main>
  );
}
