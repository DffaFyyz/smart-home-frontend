import { RadioTower, Server } from "lucide-react";
import type { useGetHealth } from "@/api/health/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusIndicator } from "@/components/ui/status-indicator";

export function SystemConnection({ health }: { health: ReturnType<typeof useGetHealth> }) {
  const isUnavailable = health.isError || health.isPaused;
  const isChecking = health.isPending && !health.isPaused;
  const apiConnected = isUnavailable ? false : health.data && health.data.status === "ok";
  const mqttConnected = apiConnected ? health.data?.mqtt?.connected : undefined;
  const connections = [
    {
      label: "Backend API",
      icon: Server,
      connected: apiConnected,
    },
    {
      label: "MQTT broker",
      icon: RadioTower,
      connected: mqttConnected,
    },
  ];

  return (
    <section aria-labelledby="connection-heading">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="connection-heading" className="text-xl font-semibold tracking-tight">
            System Connection
          </h2>
          <Button
            disabled={isChecking}
            onClick={() => void health.refetch({ cancelRefetch: false })}
          >
            Check again
          </Button>
        </div>
        <dl className="mt-4 grid gap-2 border-t border-border pt-4 sm:grid-cols-2 sm:gap-6">
          {connections.map(({ label, icon: Icon, connected }) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-background px-2.5 py-2.5 sm:px-3">
              <dt className="flex items-center gap-2 text-sm font-medium">
                <Icon aria-hidden="true" size={17} className="shrink-0 text-muted-foreground" />
                {label}
              </dt>
              <dd>
                <span role="status">
                  <StatusIndicator tone={connected ? "positive" : "neutral"}>
                    {isChecking
                      ? "Checking…"
                      : connected === undefined
                        ? "Unknown"
                        : connected
                          ? "Connected"
                          : "Disconnected"}
                  </StatusIndicator>
                </span>
              </dd>
            </div>
          ))}
        </dl>
        {isUnavailable ? (
          <p className="mt-3 text-sm text-muted-foreground">
            The backend is unavailable. HomeSync will retry automatically.
          </p>
        ) : null}
      </Card>
    </section>
  );
}
