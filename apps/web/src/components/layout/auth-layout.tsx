import * as React from "react";

import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";

interface AuthLayoutProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Layout wrapper for authentication pages (login/register)
 * Compact, minimal style matching the app
 */
export function AuthLayout({ children, className }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 relative">
      {/* Subtle background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-primary/[0.03] blur-[100px] rounded-full" />
      </div>

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center">
        {/* Logo */}
        <Link to="/" className="mb-8 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-lg bg-[#c65f43] font-serif text-base text-white"
          >
            N
          </span>
          <span className="text-[15px] font-semibold">NPlan</span>
        </Link>

        {/* Card */}
        <div
          className={cn(
            "w-full rounded-3xl bg-card p-7 shadow-lg shadow-black/5 [&_input]:h-11 [&_input]:rounded-xl [&_input]:border-0 [&_input]:bg-muted [&_input]:px-3.5 [&_button]:rounded-xl",
            className
          )}
        >
          {children}
        </div>

        {/* Footer */}
        <div className="mt-6 flex items-center gap-4 text-[11px] text-muted-foreground">
          <Link
            to="/privacy"
            className="hover:text-foreground transition-colors"
          >
            Конфиденциальность
          </Link>
          <span className="text-border">•</span>
          <Link to="/terms" className="hover:text-foreground transition-colors">
            Условия
          </Link>
        </div>
      </div>
    </div>
  );
}

interface AuthHeaderProps {
  title: string;
  description?: string;
}

/**
 * Header for auth pages
 */
export function AuthHeader({ title, description }: AuthHeaderProps) {
  return (
    <div className="flex flex-col space-y-1 text-center mb-6">
      <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

interface AuthFooterProps {
  children: React.ReactNode;
}

/**
 * Footer for auth pages
 */
export function AuthFooter({ children }: AuthFooterProps) {
  return (
    <p className="mt-6 text-center text-xs text-muted-foreground">{children}</p>
  );
}
