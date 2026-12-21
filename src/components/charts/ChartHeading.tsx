import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Encabezado de tarjeta de gráfica (propuesta de diseño): ícono en cuadrito cobalto claro,
 * título en negritas y, si hay, «| subtítulo» en grafito.
 */
export function ChartHeading({
  icon: Icon,
  title,
  subtitle,
  as: Tag = "h2",
  className,
}: {
  icon: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-control bg-[var(--cifra-brand-soft)] text-primary">
        <Icon className="h-4 w-4" strokeWidth={2} aria-hidden />
      </span>
      <Tag className="truncate font-sans text-[19px] font-bold text-foreground">{title}</Tag>
      {subtitle ? (
        <span className="truncate border-l-[1.5px] border-border pl-2.5 text-[19px] text-muted-foreground">{subtitle}</span>
      ) : null}
    </div>
  );
}
