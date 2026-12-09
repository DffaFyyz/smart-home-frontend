import { RadioTower, Server } from "lucide-react";
import { useGetHealth } from "@/api/health/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusIndicator } from "@/components/ui/status-indicator";

export function SystemConnection() {
  const health = useGetHealth();
  const apiConnected = !health.isError && health.data?.status === "ok";
  const mqttConnected = apiConnected ? health.data?.mqtt?.connected : undefined;
  const connections = [
    {
      label: "Backend API",
      icon: Server,
      connected: health.isError ? false : apiConnected ? true : undefined,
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
          <Button disabled={health.isFetching} onClick={() => void health.refetch()}>
            Check again
          </Button>
        </div>
        <dl className="mt-4 grid gap-2 border-t border-border pt-4 sm:grid-cols-2 sm:gap-6">
          {connections.map(({ label, icon: Icon, connected }) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-background px-3 py-2.5">
              <dt className="flex items-center gap-2 text-sm font-medium">
                <Icon aria-hidden="true" size={17} className="shrink-0 text-muted-foreground" />
                {label}
              </dt>
              <dd>
                <span role="status">
                  <StatusIndicator tone={!health.isFetching && connected ? "positive" : "neutral"}>
                    {health.isFetching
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
        {health.isError ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Start the backend and check its API URL, then try again.
          </p>
        ) : null}
      </Card>
    </section>
  );
}
