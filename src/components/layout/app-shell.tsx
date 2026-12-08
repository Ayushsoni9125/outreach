"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Compass,
  Bookmark,
  Mail,
  KanbanSquare,
  UserCircle,
  Settings,
  LogOut,
  Menu,
  X,
  ListChecks,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";

interface AppShellProps {
  user: {
    email: string;
    fullName: string | null;
    onboardingCompleted: boolean;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/discover", label: "Discover Founders", icon: Compass },
  { href: "/saved", label: "Saved Founders", icon: Bookmark },
  { href: "/emails", label: "Email Drafts", icon: Mail },
  { href: "/outreach", label: "Outreach Tracker", icon: KanbanSquare },
  { href: "/profile", label: "Profile & Resume", icon: UserCircle },
  { href: "/onboarding", label: "Onboarding", icon: ListChecks },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const displayName = user.fullName || user.email.split("@")[0];

  const navContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-ink"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent font-serif text-base font-semibold text-white">
              O
            </span>
            <span>Outreach</span>
          </Link>
          <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Beta
          </span>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                  active
                    ? "text-accent-ink"
                    : "text-ink-muted hover:bg-surface-muted/70 hover:text-ink"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-accent-soft shadow-[inset_3px_0_0_var(--color-accent)]"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon
                  className={cn(
                    "relative z-10 h-4 w-4 shrink-0",
                    active ? "text-accent" : "text-ink-muted"
                  )}
                  aria-hidden="true"
                />
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-4">
        {!user.onboardingCompleted ? (
          <Link
            href="/onboarding"
            className="mb-3 block rounded-lg border border-amber-200 bg-amber-soft px-3 py-2 text-xs text-amber-ink hover:bg-amber-100"
          >
            <span className="font-semibold">Finish onboarding</span>
            <span className="mt-0.5 block text-[11px] opacity-90">
              Complete your profile for accurate founder matches.
            </span>
          </Link>
        ) : null}

        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted font-mono text-xs font-semibold text-ink">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">
              {displayName}
            </p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
        </div>

        <form action="/api/auth/signout" method="POST" className="mt-3">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas">
      <a
        href="#main-content"
        className="visually-hidden focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-surface lg:block">
        {navContent}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-xs lg:hidden">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent font-serif text-base font-semibold text-white">
            O
          </span>
          <span>Outreach</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-expanded={mobileNavOpen}
          aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-ink"
        >
          {mobileNavOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] border-r border-border bg-surface shadow-lg">
            {navContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="min-w-0 lg:pl-64">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto min-h-screen w-full max-w-6xl overflow-x-hidden px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
