import type { LucideIcon } from "lucide-react";
import { LastReported } from "@/components/dashboard/last-reported";
import type { MotionState } from "@/types/sensors";

interface SensorReadingProps {
  title: string;
  icon: LucideIcon;
  value?: number | MotionState | null;
  unit?: "°C" | "%";
  lastUpdatedAt?: string | null;
  stale?: boolean;
}

export function SensorReading({
  title,
  icon: Icon,
  value = null,
  unit,
  lastUpdatedAt,
  stale = false,
}: SensorReadingProps) {
  const displayValue =
    value === "DETECTED" ? "Detected" : value === "CLEAR" ? "Clear" : value ?? "—";

  return (
    <div className="min-w-0 px-4 py-3 sm:px-5">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden="true" size={19} className="shrink-0 text-accent-foreground" />
        {title}
      </h3>
      <p className="mt-1 break-words text-2xl font-semibold tabular-nums tracking-tight">
        {displayValue}
        {typeof value === "number" && unit ? (
          <span className="ml-1 text-base font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </p>
      <LastReported timestamp={lastUpdatedAt} fallback="Awaiting data" stale={stale} />
    </div>
  );
}
