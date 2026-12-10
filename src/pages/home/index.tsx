import { DoorClosed, Droplets, Fan, Lightbulb, Radar, Thermometer } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useGetDevices } from "@/api/devices/queries";
import { useGetHealth } from "@/api/health/queries";
import { useGetSensors } from "@/api/sensors/queries";
import { DeviceCard } from "@/components/dashboard/device-card";
import { SensorReading } from "@/components/dashboard/sensor-reading";
import { SystemConnection } from "@/components/dashboard/system-connection";
import { VoiceAssistantPanel } from "@/components/dashboard/voice-assistant-panel";
import { SectionHeading } from "@/components/ui/section-heading";
import { getSocketStatus, subscribeSocketStatus } from "@/config/socket";

const powerActions = {
  active: { action: "ON", label: "On" },
  inactive: { action: "OFF", label: "Off" },
} as const;

// Wokwi publishes temperature and humidity about every five seconds.
const sensorStaleAfterMs = 30_000;

const devices = [
  { id: "light", title: "Light", icon: Lightbulb, actions: powerActions },
  { id: "fan", title: "Fan", icon: Fan, actions: powerActions },
  {
    id: "door",
    title: "Front door",
    icon: DoorClosed,
    actions: {
      active: { action: "OPEN", label: "Open" },
      inactive: { action: "CLOSE", label: "Close" },
    },
  },
] as const;

export default function HomePage() {
  const socketStatus = useSyncExternalStore(subscribeSocketStatus, getSocketStatus);
  const live = socketStatus === "Live";
  const health = useGetHealth();
  const sensorsQuery = useGetSensors(live);
  const devicesQuery = useGetDevices(live);
  const readings = sensorsQuery.data?.data;
  const reportedDevices = devicesQuery.data?.data;
  const sensorsUnavailable = sensorsQuery.isError || sensorsQuery.isPaused;
  const devicesUnavailable = devicesQuery.isError || devicesQuery.isPaused;
  let unavailableReason: string | null = null;
  const backendUnavailable = health.isError || health.isPaused;
  const mqttConnected = live
    ? devicesQuery.data?.mqtt.connected
    : backendUnavailable ? undefined : health.data?.mqtt.connected;
  const brokerDisconnected = mqttConnected === false ||
    (!live && devicesQuery.data?.mqtt.connected === false);
  if (backendUnavailable) {
    unavailableReason = "Device controls need a connection to the backend.";
  } else if (!health.data) {
    unavailableReason = "Checking connection before enabling controls…";
  } else if (brokerDisconnected) {
    unavailableReason = "Device controls need a connection to the MQTT broker.";
  } else if (devicesUnavailable || !reportedDevices) {
    unavailableReason = "Device controls need an up-to-date device list.";
  }
  const sensorNotice = sensorsUnavailable || mqttConnected === false ||
    (!live && (backendUnavailable || sensorsQuery.data?.mqtt.connected === false))
    ? readings && Object.values(readings).some(({ value }) => value !== null)
      ? "Showing last reported readings."
      : sensorsUnavailable && !backendUnavailable ? "Sensor readings unavailable." : null
    : sensorsQuery.isPending ? "Loading sensor readings…" : null;
  const deviceNotice = devicesUnavailable || brokerDisconnected || (!live && backendUnavailable)
    ? reportedDevices?.some(({ lastReportedState }) => lastReportedState !== null)
      ? "Showing last reported states."
      : devicesUnavailable && !backendUnavailable ? "Device states unavailable." : null
    : devicesQuery.isPending ? "Loading device states…" : null;

  return (
    <main id="main-content" tabIndex={-1} className="page-container space-y-8 pb-16 pt-6 sm:pt-10">
      <div id="overview" tabIndex={-1} className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Home overview</h1>
        <SystemConnection health={health} mqttConnected={mqttConnected} socketStatus={socketStatus} />
      </div>

      <VoiceAssistantPanel
        backendAvailable={!!health.data && !backendUnavailable}
        controlsUnavailable={!!unavailableReason}
        reports={reportedDevices}
        reportsUnavailable={!live && (!health.data || backendUnavailable || devicesUnavailable)}
      />

      <section id="devices" tabIndex={-1} aria-labelledby="devices-heading">
        <SectionHeading id="devices-heading" title="Devices" />
        <div role="status">
          {deviceNotice ? (
            <p className="mt-2 text-sm font-medium text-muted-foreground">{deviceNotice}</p>
          ) : null}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map(({ id, ...device }) => {
            const report = reportedDevices?.find((entry) => entry.id === id);
            return (
              <DeviceCard
                key={id}
                id={id}
                {...device}
                report={report}
                unavailableReason={unavailableReason}
              />
            );
          })}
        </div>
      </section>

      <section id="environment" aria-labelledby="environment-heading">
        <SectionHeading id="environment-heading" title="Environment" />
        <div role="status">
          {sensorNotice ? (
            <p className="mt-2 text-sm font-medium text-muted-foreground">{sensorNotice}</p>
          ) : null}
        </div>
        <div className="mt-4 grid divide-y divide-border rounded-lg border border-border bg-card md:grid-cols-3 md:divide-x md:divide-y-0">
          <SensorReading
            title="Temperature"
            icon={Thermometer}
            unit="°C"
            value={readings?.temperature.value}
            lastUpdatedAt={readings?.temperature.lastUpdatedAt}
            staleAfterMs={sensorStaleAfterMs}
          />
          <SensorReading
            title="Humidity"
            icon={Droplets}
            unit="%"
            value={readings?.humidity.value}
            lastUpdatedAt={readings?.humidity.lastUpdatedAt}
            staleAfterMs={sensorStaleAfterMs}
          />
          <SensorReading
            title="Motion"
            icon={Radar}
            value={readings?.motion.value}
            lastUpdatedAt={readings?.motion.lastUpdatedAt}
          />
        </div>
      </section>
    </main>
  );
}
