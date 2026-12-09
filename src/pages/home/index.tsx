import { DoorClosed, Droplets, Fan, Lightbulb, Radar, Thermometer } from "lucide-react";
import { DeviceCard } from "@/components/dashboard/device-card";
import { SensorCard } from "@/components/dashboard/sensor-card";
import { SystemConnection } from "@/components/dashboard/system-connection";
import { VoiceAssistantPanel } from "@/components/dashboard/voice-assistant-panel";
import { SectionHeading } from "@/components/ui/section-heading";

const powerActions = [
  { action: "ON", label: "ON" },
  { action: "OFF", label: "OFF" },
] as const;

const doorActions = [
  { action: "OPEN", label: "Open" },
  { action: "CLOSE", label: "Close" },
] as const;

export default function HomePage() {
  return (
    <main className="page-container space-y-8 pb-16 pt-10 sm:space-y-10 sm:pt-14">
      <section
        id="overview"
        tabIndex={-1}
        aria-labelledby="overview-heading"
        className="dashboard-section"
      >
        <h1 id="overview-heading" className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Home Overview
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground sm:text-lg">
          Monitor and manage your smart home in one place.
        </p>
      </section>

      <SystemConnection />

      <section id="environment" aria-labelledby="environment-heading">
        <SectionHeading
          id="environment-heading"
          title="Environment"
          description="Latest sensor readings from your home."
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SensorCard title="Temperature" icon={Thermometer} unit="°C" />
          <SensorCard title="Humidity" icon={Droplets} unit="%" />
          <SensorCard title="Motion" icon={Radar} />
        </div>
      </section>

      <section id="devices" tabIndex={-1} aria-labelledby="devices-heading" className="dashboard-section">
        <SectionHeading
          id="devices-heading"
          title="My Devices"
          description="Last reported states and controls for your devices."
        />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DeviceCard title="Light" icon={Lightbulb} actions={powerActions} />
          <DeviceCard title="Fan" icon={Fan} actions={powerActions} />
          <DeviceCard title="Front Door" icon={DoorClosed} actions={doorActions} />
        </div>
      </section>

      <VoiceAssistantPanel />
    </main>
  );
}
