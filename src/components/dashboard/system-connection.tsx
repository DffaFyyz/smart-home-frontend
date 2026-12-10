import { Activity, RadioTower, Server } from "lucide-react";
import type { useGetHealth } from "@/api/health/queries";
import { Button } from "@/components/ui/button";
import { StatusIndicator } from "@/components/ui/status-indicator";
import type { getSocketStatus } from "@/config/socket";

interface SystemConnectionProps {
  health: ReturnType<typeof useGetHealth>;
  mqttConnected: boolean | undefined;
  socketStatus: ReturnType<typeof getSocketStatus>;
}

export function SystemConnection({ health, mqttConnected, socketStatus }: SystemConnectionProps) {
  const isUnavailable = health.isError || health.isPaused;
  const isChecking = health.isPending && !health.isPaused;
  const apiConnected = isUnavailable ? false : health.data && health.data.status === "ok";
  const realtimeLabel = isUnavailable && socketStatus !== "Live" ? "Offline" : socketStatus;
  const outage = isUnavailable
    ? "Can't reach the backend. HomeSync will check again automatically."
    : mqttConnected === false
      ? "The MQTT broker is disconnected. Device updates and commands are paused."
      : null;
  const connections = [
    {
      label: "Backend API",
      icon: Server,
      labelText: isChecking ? "Checking…" : apiConnected ? "Connected" : "Disconnected",
      positive: apiConnected,
    },
    {
      label: "MQTT broker",
      icon: RadioTower,
      labelText: mqttConnected === undefined ? "Unknown" : mqttConnected ? "Connected" : "Disconnected",
      positive: mqttConnected,
    },
    {
      label: "Real-time",
      icon: Activity,
      labelText: realtimeLabel,
      positive: socketStatus === "Live",
    },
  ];

  return (
    <section aria-label="Connection status" className="border-y border-border">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5">
        <dl className="grid gap-x-5 gap-y-1 py-1 sm:flex sm:flex-wrap">
          {connections.map(({ label, icon: Icon, labelText, positive }) => (
            <div key={label} className="flex items-center gap-2">
              <dt className="flex items-center gap-2 text-sm font-medium">
                <Icon aria-hidden="true" size={17} className="shrink-0 text-muted-foreground" />
                {label}
              </dt>
              <dd>
                <span role="status">
                  <StatusIndicator tone={positive ? "positive" : "neutral"}>
                    {labelText}
                  </StatusIndicator>
                </span>
              </dd>
            </div>
          ))}
        </dl>
        <Button
          variant="secondary"
          className="touch-manipulation"
          disabled={isChecking}
          onClick={() => void health.refetch({ cancelRefetch: false })}
        >
          Check again
        </Button>
      </div>
      <div role="status">
        {outage ? (
          <p className="my-2 rounded-lg bg-card px-3 py-2.5 text-sm text-foreground">{outage}</p>
        ) : null}
      </div>
    </section>
  );
}
