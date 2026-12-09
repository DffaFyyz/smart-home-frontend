import { DoorClosed, Fan, Lightbulb, LoaderCircle, Mic, Square } from "lucide-react";
import { useRef } from "react";
import { useGetVoiceHealth, useSendVoiceCommand } from "@/api/voice/queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { recordingLimitMs, useMicrophoneRecording } from "@/hooks/useMicrophoneRecording";
import type { DeviceReport } from "@/types/devices";

const devices = {
  light: { name: "Light", icon: Lightbulb },
  fan: { name: "Fan", icon: Fan },
  door: { name: "Front Door", icon: DoorClosed },
};
const actions = { ON: "Turn on", OFF: "Turn off", OPEN: "Open", CLOSE: "Close" };
const states = { ON: "On", OFF: "Off", OPEN: "Open", CLOSED: "Closed" };
const confirmation = {
  pending_device_confirmation: "Awaiting confirmation",
  confirmed: "Device confirmed",
  timeout: "Device not confirmed",
};
const examples = [
  "Turn on the light", "Turn off the light", "Turn on the fan",
  "Switch the fan off", "Open the door", "Close the door",
];

interface VoiceAssistantPanelProps {
  backendAvailable: boolean;
  controlsUnavailable: string | null;
  reports?: DeviceReport[];
  reportsUnavailable: boolean;
}

export function VoiceAssistantPanel({
  backendAvailable,
  controlsUnavailable,
  reports,
  reportsUnavailable,
}: VoiceAssistantPanelProps) {
  const health = useGetVoiceHealth(backendAvailable);
  const modelStatus = backendAvailable && !health.isPaused && !health.isError
    ? health.data ?? "unknown"
    : "unknown";
  const readiness = {
    ready: "Model ready",
    loading: "Model loading",
    unavailable: "Speech service unavailable",
    unknown: "Speech readiness unknown",
  }[modelStatus];
  const blockedReason = controlsUnavailable ?? (modelStatus === "ready" ? null : readiness);
  const upload = useSendVoiceCommand();
  const uploadInFlight = useRef(false);
  const recording = useMicrophoneRecording(blockedReason, (audio) => {
    if (uploadInFlight.current) return;
    uploadInFlight.current = true;
    upload.mutateAsync({ audio }).finally(() => {
      uploadInFlight.current = false;
    }).catch(() => {
      // Mutation errors are reflected in the panel.
    });
  });
  const isRecording = recording.phase === "recording";
  const isFinishing = recording.phase === "finishing";
  const isProcessing = upload.isPending;
  const result = upload.data?.result;
  const command = result?.command;
  const device = command && devices[command.device];
  const report = command && reports?.find(({ id }) => id === command.device);
  const lastCommand = report?.lastCommand;
  const RecorderIcon = isRecording ? Square : isFinishing || isProcessing ? LoaderCircle : Mic;
  const buttonLabel = {
    idle: isProcessing ? "Processing audio…" : "Tap to speak",
    permission: "Waiting for microphone permission…",
    recording: "Stop recording",
    finishing: "Preparing recording…",
  }[recording.phase];

  function toggleRecording() {
    if (isRecording) {
      recording.stop();
    } else if (recording.phase === "idle" && !blockedReason && !uploadInFlight.current) {
      upload.reset();
      void recording.start();
    }
  }

  return (
    <section id="voice-assistant" tabIndex={-1} aria-labelledby="voice-heading">
      <Card className="border-l-2 border-l-primary">
        <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
          <SectionHeading
            id="voice-heading"
            title="Voice Assistant"
            description="Powered by Faster-Whisper"
          />
          <div role="status">
            <StatusIndicator tone={modelStatus === "ready" ? "positive" : "neutral"}>
              {readiness}
            </StatusIndicator>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(10rem,1fr)_minmax(0,2fr)]">
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border px-3 py-4 text-center">
            <Button
              className="size-16 !rounded-full !p-0"
              aria-label={buttonLabel}
              aria-describedby="voice-control-message"
              disabled={!isRecording && (recording.phase !== "idle" || isProcessing || !!blockedReason)}
              onClick={toggleRecording}
            >
              <RecorderIcon size={26} aria-hidden="true" className={isFinishing || isProcessing ? "motion-safe:animate-spin" : undefined} />
            </Button>
            <span className="text-sm font-medium" role="status">{buttonLabel}</span>
            {isRecording ? (
              <div className="flex flex-wrap items-center justify-center gap-x-3">
                <span className="text-sm tabular-nums text-accent-foreground" role="timer">
                  {(Math.min(recording.elapsedMs, recordingLimitMs) / 1000).toFixed(1)} / 9 s
                </span>
                <Button variant="secondary" onClick={recording.cancel}>Cancel</Button>
              </div>
            ) : null}
            <div id="voice-control-message" role="status" className="text-sm text-muted-foreground">
              {recording.error ?? controlsUnavailable}
            </div>
          </div>

          <div className="min-w-0 rounded-lg bg-background px-4 py-4 text-sm">
            <h3 className="font-medium">Transcription</h3>
            <div role="status" className="mt-1 space-y-2">
              <p className="break-words text-muted-foreground">
                {isProcessing
                  ? "Transcribing your recording…"
                  : result
                    ? result.transcription || "No speech detected."
                    : "Your transcript will appear here."}
              </p>
              {command && device ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                  <device.icon size={16} aria-hidden="true" />
                  <span>{device.name}: {actions[command.action]}</span>
                  <StatusIndicator>
                    {result.status === "execution_failed" ? "Execution failed" : "Accepted for delivery"}
                  </StatusIndicator>
                </div>
              ) : null}
              {result?.status === "no_command" ? <p>No command recognized.</p> : null}
              {upload.data?.message || upload.isError ? (
                <p>{upload.data?.message ?? "Delivery uncertain. Check the device state."}</p>
              ) : null}
              {command ? (
                <div className="space-y-1 border-t border-border pt-2 text-muted-foreground">
                  <p>Last reported state: {report?.lastReportedState ? states[report.lastReportedState] : "Unknown"}</p>
                  <p>
                    Latest tracked command: {reportsUnavailable
                      ? "Status unavailable"
                      : lastCommand
                        ? `${actions[lastCommand.action]} — ${confirmation[lastCommand.status]}`
                        : "None reported yet"}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <h3 className="font-medium text-foreground">Try saying</h3>
          <ul className="flex flex-wrap gap-1.5">
            {examples.map((example) => (
              <li key={example} className="rounded-full border border-border px-2.5 py-0.5">
                {example}
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </section>
  );
}
