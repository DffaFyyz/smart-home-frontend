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
  door: { name: "Front door", icon: DoorClosed },
};
const actions = { ON: "Turn on", OFF: "Turn off", OPEN: "Open", CLOSE: "Close" };
const states = { ON: "On", OFF: "Off", OPEN: "Open", CLOSED: "Closed" };
const confirmation = {
  pending_device_confirmation: "Awaiting confirmation",
  confirmed: "Device confirmed",
  timeout: "Device not confirmed",
};
interface VoiceAssistantPanelProps {
  backendAvailable: boolean;
  controlsUnavailable: boolean;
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
    ready: "Ready",
    loading: "Starting speech recognition…",
    unavailable: "Speech recognition unavailable",
    unknown: health.isPending ? "Checking speech recognition…" : "Speech status unknown",
  }[modelStatus];
  const blockedReason = controlsUnavailable
    ? "Voice commands are paused."
    : modelStatus === "ready" ? null : readiness;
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
  const showOutput = isProcessing || !!upload.data || upload.isError;
  const command = result?.command;
  const device = command && devices[command.device];
  const report = command && reports?.find(({ id }) => id === command.device);
  const lastCommand = report?.lastCommand;
  const RecorderIcon = isRecording ? Square : isFinishing || isProcessing ? LoaderCircle : Mic;
  const buttonLabel = {
    idle: isProcessing ? "Transcribing…" : "Start recording",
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
      <Card className="border-t-2 border-t-primary">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
          <SectionHeading id="voice-heading" title="Voice assistant" />
          <div role="status">
            <StatusIndicator tone={!blockedReason ? "positive" : "neutral"}>
              {controlsUnavailable ? "Voice commands paused" : readiness}
            </StatusIndicator>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-x-6">
          <div>
            <Button
              className="min-h-12 max-w-full touch-manipulation !whitespace-normal text-left"
              aria-describedby="voice-instructions voice-control-message"
              disabled={!isRecording && (recording.phase !== "idle" || isProcessing || !!blockedReason)}
              onClick={toggleRecording}
            >
              <RecorderIcon
                size={19}
                aria-hidden="true"
                className={isFinishing || isProcessing ? "shrink-0 motion-safe:animate-spin" : "shrink-0"}
              />
              {buttonLabel}
            </Button>
          </div>
          <div id="voice-instructions" className="self-center text-sm">
            <p>Try saying <strong className="font-semibold">"Turn on the light."</strong></p>
            <p className="mt-0.5 text-muted-foreground">Stop recording to see what HomeSync heard.</p>
          </div>
        </div>
        <div id="voice-control-message" role="status" className="text-sm text-muted-foreground">
          {isRecording ? <span className="sr-only">Recording started.</span> : null}
          {recording.error ? <p className="mt-3">{recording.error}</p> : null}
        </div>
        {isRecording ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3">
            <span className="text-sm tabular-nums text-accent-foreground" role="timer">
              {(Math.min(recording.elapsedMs, recordingLimitMs) / 1000).toFixed(1)} / 9 s
            </span>
            <Button variant="secondary" onClick={recording.cancel}>Cancel</Button>
          </div>
        ) : null}

        <div role="status">
          {showOutput ? (
            <div className="mt-4 min-w-0 space-y-2 rounded-lg bg-background px-4 py-3 text-sm">
              <h3 className="font-medium">{isProcessing || result ? "What HomeSync heard" : "Voice command"}</h3>
              {isProcessing || result ? (
                <p className="break-words text-muted-foreground">
                  {isProcessing ? "Transcribing your recording…" : result?.transcription || "No speech detected."}
                </p>
              ) : null}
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
                        ? `${actions[lastCommand.action]} (${confirmation[lastCommand.status].toLowerCase()})`
                        : "None reported yet"}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>
    </section>
  );
}
