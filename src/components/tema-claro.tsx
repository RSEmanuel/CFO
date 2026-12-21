"use client";

import { usaTemaDelSistema } from "@/lib/tema";
import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";

/** Mantiene `data-theme="light"` en el portal al navegar entre la landing y el portal. */
export function TemaClaro() {
  const pathname = usePathname() ?? "/";
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (usaTemaDelSistema(pathname)) {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", "light");
    }
  }, [pathname]);
  return null;
}
