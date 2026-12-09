import { DoorClosed, Droplets, Fan, Lightbulb, Radar, Thermometer } from "lucide-react";
import { useGetDevices } from "@/api/devices/queries";
import { useGetHealth } from "@/api/health/queries";
import { useGetSensors } from "@/api/sensors/queries";
import { DeviceCard } from "@/components/dashboard/device-card";
import { SensorCard } from "@/components/dashboard/sensor-card";
import { SystemConnection } from "@/components/dashboard/system-connection";
import { VoiceAssistantPanel } from "@/components/dashboard/voice-assistant-panel";
import { SectionHeading } from "@/components/ui/section-heading";

const powerActions = {
  active: { action: "ON", label: "On" },
  inactive: { action: "OFF", label: "Off" },
} as const;

// Wokwi publishes temperature and humidity about every five seconds.
const sensorStaleAfterMs = 30_000;

function isStaleReading(timestamp: string | null | undefined, checkedAt: number) {
  return !!timestamp && checkedAt - Date.parse(timestamp) >= sensorStaleAfterMs;
}

const devices = [
  { id: "light", title: "Light", description: "Lighting", icon: Lightbulb, actions: powerActions },
  { id: "fan", title: "Fan", description: "Ventilation", icon: Fan, actions: powerActions },
  {
    id: "door",
    title: "Front Door",
    description: "Access control",
    icon: DoorClosed,
    actions: {
      active: { action: "OPEN", label: "Open" },
      inactive: { action: "CLOSE", label: "Close" },
    },
  },
] as const;

export default function HomePage() {
  const health = useGetHealth();
  const sensorsQuery = useGetSensors();
  const devicesQuery = useGetDevices();
  const readings = sensorsQuery.data?.data;
  const reportedDevices = devicesQuery.data?.data;
  const sensorsUnavailable = sensorsQuery.isError || sensorsQuery.isPaused;
  const devicesUnavailable = devicesQuery.isError || devicesQuery.isPaused;
  let unavailableReason: string | null = null;
  if (health.isError || health.isPaused) {
    unavailableReason = "Controls unavailable: backend connection could not be verified.";
  } else if (!health.data) {
    unavailableReason = "Checking connection before enabling controls…";
  } else if (!health.data.mqtt.connected || devicesQuery.data?.mqtt.connected === false) {
    unavailableReason = "Controls unavailable: MQTT broker disconnected.";
  } else if (devicesUnavailable || !reportedDevices) {
    unavailableReason = "Controls unavailable: device status could not be verified.";
  }
  const sensorNotice = sensorsUnavailable
    ? readings
      ? "Sensor updates unavailable. Showing last known readings."
      : "Sensor readings unavailable. Retrying automatically."
    : sensorsQuery.isPending
      ? "Loading sensor readings…"
      : sensorsQuery.data?.mqtt.connected === false
        ? "MQTT broker disconnected. Showing last known readings."
        : null;
  const deviceNotice = devicesUnavailable
    ? reportedDevices
      ? "Device updates unavailable. Showing last known states."
      : "Device states unavailable. Retrying automatically."
    : devicesQuery.isPending
      ? "Loading device states…"
      : devicesQuery.data?.mqtt.connected === false
        ? "MQTT broker disconnected. Showing last known states."
        : null;

  return (
    <main id="main-content" tabIndex={-1} className="page-container space-y-8 pb-16 pt-10 sm:space-y-10 sm:pt-14">
      <section
        id="overview"
        tabIndex={-1}
        aria-labelledby="overview-heading"
      >
        <h1 id="overview-heading" className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Home Overview
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground sm:text-lg">
          Monitor and manage your smart home in one place.
        </p>
      </section>

      <SystemConnection health={health} />

      <section id="environment" aria-labelledby="environment-heading">
        <SectionHeading
          id="environment-heading"
          title="Environment"
          description="Latest sensor readings from your home."
        />
        <div role="status">
          {sensorNotice ? (
            <p className="mt-2 text-sm font-medium text-muted-foreground">{sensorNotice}</p>
          ) : null}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SensorCard
            title="Temperature"
            icon={Thermometer}
            unit="°C"
            value={readings?.temperature.value}
            lastUpdatedAt={readings?.temperature.lastUpdatedAt}
            stale={isStaleReading(readings?.temperature.lastUpdatedAt, sensorsQuery.dataUpdatedAt)}
          />
          <SensorCard
            title="Humidity"
            icon={Droplets}
            unit="%"
            value={readings?.humidity.value}
            lastUpdatedAt={readings?.humidity.lastUpdatedAt}
            stale={isStaleReading(readings?.humidity.lastUpdatedAt, sensorsQuery.dataUpdatedAt)}
          />
          <SensorCard
            title="Motion"
            icon={Radar}
            value={readings?.motion.value}
            lastUpdatedAt={readings?.motion.lastUpdatedAt}
          />
        </div>
      </section>

      <section id="devices" tabIndex={-1} aria-labelledby="devices-heading">
        <SectionHeading
          id="devices-heading"
          title="My Devices"
          description="Last reported states and controls for your devices."
        />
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

      <VoiceAssistantPanel
        backendAvailable={!!health.data && !health.isError && !health.isPaused}
        controlsUnavailable={unavailableReason}
        reports={reportedDevices}
        reportsUnavailable={!health.data || health.isError || health.isPaused || devicesUnavailable}
      />
    </main>
  );
}
