import { Outlet, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";

/** Fade just the new route without remounting shared layout, forms or navigation. */
export function RouteMotion() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const previousPath = useRef(pathname);
  const content = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const changed = previousPath.current !== pathname;
    previousPath.current = pathname;
    if (
      !changed ||
      reducedMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const animation = content.current?.animate?.(
      [{ opacity: 0.82 }, { opacity: 1 }],
      {
        duration: motionTokens.duration.standard * 1000,
        easing: `cubic-bezier(${motionTokens.ease.enter.join(", ")})`,
      }
    );
    return () => animation?.cancel();
  }, [pathname, reducedMotion]);

  return (
    <div ref={content} className="nplan-route">
      <Outlet />
    </div>
  );
}
