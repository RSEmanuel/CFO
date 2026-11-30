"use client";

import { useLocale } from "@/context/LocaleContext";
import { useSession } from "@/context/SessionContext";

/** Nombre de la empresa activa, en el idioma activo, para pantalla y archivos exportados. */
export function useEmpresaNombre(): string {
  const { t, dato } = useLocale();
  const { tenantId, tenants, user } = useSession();
  const name = tenants.find((tenant) => tenant.id === tenantId)?.name ?? (user?.tenant.id === tenantId ? user.tenant.name : undefined);
  return name ? dato(name) : t("resultados.companyFallback");
}
