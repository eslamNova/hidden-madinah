"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * After a move to another page, screen readers continue from the new page's
 * start instead of staying on the link that was pressed (often in the bottom
 * bar, after everything). Links to a part of a page keep their own target.
 */
export function FocusOnNavigate() {
  const pathname = usePathname();
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    if (window.location.hash) return;
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}
