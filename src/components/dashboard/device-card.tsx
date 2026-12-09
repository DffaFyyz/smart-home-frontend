import type { LucideIcon } from "lucide-react";
import { LastReported } from "@/components/dashboard/last-reported";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusIndicator } from "@/components/ui/status-indicator";

type DeviceAction = "ON" | "OFF" | "OPEN" | "CLOSE";
type DeviceState = "ON" | "OFF" | "OPEN" | "CLOSED";

interface DeviceCardProps {
  title: string;
  icon: LucideIcon;
  actions: readonly { action: DeviceAction; label: string }[];
  reportedState?: DeviceState | null;
  lastUpdatedAt?: string | null;
  lastCommand?: {
    action: DeviceAction;
    status: "pending_device_confirmation" | "confirmed" | "timeout";
  } | null;
  onCommand?: (action: DeviceAction) => void;
}

export function DeviceCard({
  title,
  icon: Icon,
  actions,
  reportedState,
  lastUpdatedAt,
  lastCommand,
  onCommand,
}: DeviceCardProps) {
  const isActive = reportedState === "ON" || reportedState === "OPEN";
  const isPending = lastCommand?.status === "pending_device_confirmation";
  const controlsDisabled = !onCommand || isPending;

  return (
    <Card className="flex flex-col">
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${isActive ? "bg-accent text-accent-foreground" : "bg-background text-muted-foreground"}`}>
          <Icon aria-hidden="true" size={20} />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          <StatusIndicator tone={isActive ? "positive" : "neutral"}>
            {reportedState ?? "Unknown"}
          </StatusIndicator>
        </div>
      </div>
      <div className="mt-3">
        <LastReported timestamp={lastUpdatedAt} fallback="No state reported yet" />
      </div>
      <div className="mt-auto pt-4">
        <div className="grid grid-cols-2 gap-2">
          {actions.map(({ action, label }, index) => (
            <Button
              key={action}
              variant={index === 0 && !controlsDisabled ? "primary" : "secondary"}
              aria-label={`${title}: ${label}`}
              disabled={controlsDisabled}
              onClick={() => onCommand?.(action)}
            >
              {label}
            </Button>
          ))}
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">
          {isPending
            ? `Awaiting confirmation for ${lastCommand.action}`
            : lastCommand?.status === "timeout"
              ? `Confirmation timed out for ${lastCommand.action}`
              : !onCommand
                ? "Controls unavailable"
                : ""}
        </p>
      </div>
    </Card>
  );
}
