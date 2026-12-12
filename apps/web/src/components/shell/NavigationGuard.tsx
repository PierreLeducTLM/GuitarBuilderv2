"use client";

import Link from "next/link";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
} from "react";

/**
 * Called before the app's own links navigate. Returns true when it takes the navigation
 * over (for example to ask about unsaved changes first), which cancels the link.
 */
export type NavigationGuard = (href: string) => boolean;

const GuardContext = createContext<RefObject<NavigationGuard | null> | null>(null);

/** Holds the page's navigation guard, if any (guitar-design: Unsaved Changes). */
export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const guard = useRef<NavigationGuard | null>(null);
  return <GuardContext.Provider value={guard}>{children}</GuardContext.Provider>;
}

/** Registers `guard` while the calling component is mounted. */
export function useNavigationGuard(guard: NavigationGuard) {
  const holder = useContext(GuardContext);
  const latest = useRef(guard);
  latest.current = guard;
  useEffect(() => {
    if (!holder) return;
    const registered: NavigationGuard = (href) => latest.current(href);
    holder.current = registered;
    return () => {
      if (holder.current === registered) holder.current = null;
    };
  }, [holder]);
}

/** A link that asks the page's navigation guard before navigating. */
export function GuardedLink({ onNavigate, ...props }: ComponentProps<typeof Link>) {
  const holder = useContext(GuardContext);
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        onNavigate?.(event);
        if (holder?.current?.(String(props.href))) event.preventDefault();
      }}
    />
  );
}
