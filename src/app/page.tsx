"use client";

import { hasSessionHint } from "@/lib/api";
import { isClientDevAuthBypass } from "@/lib/dev-flags";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(hasSessionHint() || isClientDevAuthBypass ? "/dashboard" : "/login");
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      Redirigiendo…
    </main>
  );
}
