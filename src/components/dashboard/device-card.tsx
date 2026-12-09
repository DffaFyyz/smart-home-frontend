import { Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { useId, useRef } from "react";
import { getDeviceCommandError, useSendDeviceCommand } from "@/api/devices/queries";
import { LastReported } from "@/components/dashboard/last-reported";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusIndicator } from "@/components/ui/status-indicator";
import type { DeviceAction, DeviceId, DeviceReport, DeviceState } from "@/types/devices";

const stateLabels: Record<DeviceState, string> = {
  ON: "On",
  OFF: "Off",
  OPEN: "Open",
  CLOSED: "Closed",
};

interface Action {
  action: DeviceAction;
  label: string;
}

interface DeviceCardProps {
  id: DeviceId;
  title: string;
  description: string;
  icon: LucideIcon;
  actions: { active: Action; inactive: Action };
  report?: DeviceReport;
  unavailableReason: string | null;
}

export function DeviceCard({
  id,
  title,
  description,
  icon: Icon,
  actions,
  report,
  unavailableReason,
}: DeviceCardProps) {
  const command = useSendDeviceCommand(id);
  const submitting = useRef(false);
  const statusId = useId();
  const { lastReportedState: reportedState, lastUpdatedAt, lastCommand } = report ?? {};
  const isActive = reportedState === "ON" || reportedState === "OPEN";
  const isPending = lastCommand?.status === "pending_device_confirmation";
  const controlsDisabled = !!unavailableReason || isPending || command.isPending;
  const error = command.result instanceof Error ? getDeviceCommandError(command.result) : null;
  let progress = "";
  if (command.isPending && command.result === null) {
    progress = "Sending…";
  } else if (isPending || (command.isPending && command.result === "accepted")) {
    progress = "Confirming…";
  } else if (command.isPending) {
    progress = "Checking…";
  }
  const timeout = !progress && lastCommand?.status === "timeout"
    ? "The device did not confirm the last command in time. The actual device state may have changed."
    : null;
  const detailLabel = unavailableReason
    ? "Unavailable"
    : progress || (error ? "Command issue" : "Details");
  const showErrorWarning = detailLabel === "Command issue";

  async function sendCommand(action: DeviceAction) {
    if (controlsDisabled || submitting.current) return;
    submitting.current = true;
    try {
      await command.mutateAsync(action);
    } catch {
      // The mutation exposes the error in the card.
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Card className="flex flex-col">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${isActive ? "bg-accent text-accent-foreground" : "bg-background text-muted-foreground"}`}>
          <Icon aria-hidden="true" size={20} />
        </span>
        {reportedState ? (
          <button
            type="button"
            role="switch"
            aria-label={title}
            aria-checked={isActive}
            aria-describedby={statusId}
            disabled={controlsDisabled}
            onClick={() => void sendCommand((isActive ? actions.inactive : actions.active).action)}
            className="grid h-11 w-11 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-70"
          >
            <span
              aria-hidden="true"
              className={`flex h-6 w-11 items-center rounded-full p-1 transition-colors motion-reduce:transition-none ${
                isActive ? "bg-[var(--action)]" : "bg-muted-foreground"
              }`}
            >
              <span className={`size-4 rounded-full shadow-sm transition-transform motion-reduce:transition-none ${
                isActive ? "translate-x-5 bg-[var(--action-foreground)]" : "bg-card"
              }`} />
            </span>
          </button>
        ) : (
          <div role="group" aria-label={`Set ${title} before it has synced`} className="flex gap-1.5">
            {[actions.active, actions.inactive].map(({ action, label }) => (
              <Button
                key={action}
                variant="secondary"
                aria-label={`${title}: ${label}`}
                aria-describedby={statusId}
                disabled={controlsDisabled}
                onClick={() => void sendCommand(action)}
                className="!min-h-8 !px-2.5 !text-xs"
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </div>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      <div className="mt-3 flex min-h-8 items-center justify-between gap-2 border-t border-border pt-2">
        <StatusIndicator tone={isActive ? "positive" : "neutral"}>
          {reportedState ? stateLabels[reportedState] : "Not synced"}
        </StatusIndicator>
        <details className="relative">
          <summary
            aria-label={`${title}: ${detailLabel === "Details" ? "details" : `${detailLabel}, show details`}`}
            className={`flex min-h-6 cursor-pointer list-none items-center gap-1 whitespace-nowrap rounded text-xs font-medium [&::-webkit-details-marker]:hidden ${
              showErrorWarning
                ? "text-amber-800 dark:text-amber-300"
                : "text-muted-foreground"
            }`}
          >
            {showErrorWarning
              ? <TriangleAlert size={14} aria-hidden="true" />
              : <Info size={14} aria-hidden="true" />}
            {detailLabel}
          </summary>
          <div className="absolute right-0 top-full z-10 mt-2 w-60 max-w-[calc(100vw-4rem)] space-y-2 rounded-lg border border-border bg-card p-3 text-sm shadow-md">
            <LastReported timestamp={lastUpdatedAt} fallback="This device has not reported a state yet." />
            {progress ? <p>{progress}</p> : null}
            {unavailableReason ? <p>{unavailableReason}</p> : null}
            {error ? <p>{error}</p> : null}
            {timeout ? <p>{timeout}</p> : null}
          </div>
        </details>
      </div>
      <p id={statusId} role="status" className="sr-only">
        {[
          !reportedState && "This device has not reported a state yet.",
          progress,
          unavailableReason,
          error,
          timeout,
        ].filter(Boolean).join(" ")}
      </p>
    </Card>
  );
}
