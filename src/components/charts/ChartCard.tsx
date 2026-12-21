"use client";

import { ExpandableChartCard } from "@/components/charts/ExpandableChartCard";
import type { ReactNode } from "react";

export function ChartCard({
  id,
  title,
  heightClass = "h-80",
  children,
}: {
  id: string;
  title: string;
  /** Qué mide la gráfica, en lenguaje de negocio. Bajo el título. */
  heightClass?: string;
  children: ReactNode;
}) {
  return (
    <ExpandableChartCard id={id} title={title} heightClass={heightClass}>
      {children}
    </ExpandableChartCard>
  );
}
