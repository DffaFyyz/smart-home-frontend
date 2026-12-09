import type { LucideIcon } from "lucide-react";
import { LastReported } from "@/components/dashboard/last-reported";
import { Card } from "@/components/ui/card";

interface SensorCardProps {
  title: string;
  icon: LucideIcon;
  value?: number | "DETECTED" | "CLEAR" | null;
  unit?: "°C" | "%";
  lastUpdatedAt?: string | null;
}

export function SensorCard({
  title,
  icon: Icon,
  value = null,
  unit,
  lastUpdatedAt,
}: SensorCardProps) {
  return (
    <Card>
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden="true" size={19} className="shrink-0 text-accent-foreground" />
        {title}
      </h3>
      <p className="mb-1 mt-4 min-h-9 text-3xl font-semibold tabular-nums tracking-tight">
        {value ?? "—"}
        {typeof value === "number" && unit ? (
          <span className="ml-1 text-lg font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </p>
      <LastReported timestamp={lastUpdatedAt} fallback="Awaiting data" />
    </Card>
  );
}
