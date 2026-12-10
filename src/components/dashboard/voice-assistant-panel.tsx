import { AudioLines, DoorClosed, Fan, Lightbulb, LoaderCircle, Mic, Square } from "lucide-react";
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
  pending_device_confirmation: "Awaiting device confirmation",
  confirmed: "Device state confirmed",
  timeout: "Confirmation timed out",
};
const examples = ["Turn on the light", "Switch the fan off", "Open the door"];
const barCount = 23;
const silentLevels = Array<number>(barCount).fill(0);

function waveformPath(levels: number[]) {
  return levels.map((level, index) => {
    const halfHeight = 1 + Math.round(Math.min(1, Math.sqrt(level) * 2) * 13);
    return `M${2 + index * 8} ${16 - halfHeight}v${halfHeight * 2}`;
  }).join(" ");
}

const silentWaveform = waveformPath(silentLevels);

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
  const waveform = useRef<SVGPathElement>(null);
  const levels = useRef(silentLevels);

  function showLevel(level: number | null) {
    levels.current = level === null ? silentLevels : [...levels.current.slice(1), level];
    waveform.current?.setAttribute("d", level === null ? silentWaveform : waveformPath(levels.current));
  }

  const recording = useMicrophoneRecording(blockedReason, (audio) => {
    if (uploadInFlight.current) return;
    uploadInFlight.current = true;
    upload.mutateAsync({ audio }).finally(() => {
      uploadInFlight.current = false;
    }).catch(() => {
      // Mutation errors are reflected in the panel.
    });
  }, showLevel);
  const isRecording = recording.phase === "recording";
  const isRequesting = recording.phase === "permission";
  const isFinishing = recording.phase === "finishing";
  const isProcessing = upload.isPending;
  const isWorking = isFinishing || isProcessing;
  const result = upload.data?.result;
  const command = result?.command;
  const device = command && devices[command.device];
  const report = command && reports?.find(({ id }) => id === command.device);
  const lastCommand = report?.lastCommand;
  const canCancel = isRecording || isFinishing;
  const controlDisabled = !isRecording && (isRequesting || isWorking || !!blockedReason);
  const RecorderIcon = isRecording ? Square : isRequesting || isWorking ? LoaderCircle : Mic;
  const buttonLabel = isRecording ? "Stop recording" : "Start recording";
  const controlStatus = isRequesting ? "Waiting for microphone permission…"
    : isRecording ? "Listening…"
    : isFinishing ? "Preparing recording…"
    : isProcessing ? "Finalizing transcription…"
    : blockedReason ?? "Ready to record";
  const livePreviewUnavailable = isRecording && recording.previewStatus === "unavailable";
  const uploadError = upload.data?.message ?? (upload.isError ? "Delivery uncertain. Check the device state." : null);
  const commandStatus = result?.status === "execution_failed" ? "Execution failed" : "Accepted for delivery";
  const trackedStatus = reportsUnavailable ? "Status unavailable"
    : lastCommand ? `${actions[lastCommand.action]} · ${confirmation[lastCommand.status]}`
    : "None reported yet";
  const seconds = Math.floor(Math.min(recording.elapsedMs, recordingLimitMs) / 1000);

  function toggleRecording() {
    if (controlDisabled || uploadInFlight.current) return;
    if (isRecording) {
      recording.stop();
    } else if (recording.phase === "idle") {
      upload.reset();
      void recording.start();
    }
  }

  return (
    <section id="voice-assistant" tabIndex={-1} aria-labelledby="voice-heading">
      <Card className="border-t-2 border-t-primary">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
              <AudioLines size={20} aria-hidden="true" />
            </span>
            <div>
              <SectionHeading id="voice-heading" title="Voice assistant" />
              <p className="text-xs text-muted-foreground">Powered by Faster-Whisper</p>
            </div>
          </div>
          <div>
            <StatusIndicator tone={modelStatus === "ready" ? "positive" : "neutral"}>
              {modelStatus === "ready" ? "Speech ready" : readiness}
            </StatusIndicator>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex min-w-0 flex-col items-center rounded-lg border border-border bg-background p-3 text-center">
            <Button
              id="voice-record-control"
              className={`min-h-12 min-w-40 max-w-full touch-manipulation !whitespace-normal !rounded-full ${
                isRecording ? "!bg-red-700 !text-white hover:!bg-red-800"
                  : controlDisabled ? "!border-border !bg-card !text-muted-foreground cursor-not-allowed" : ""
              }`}
              aria-describedby="voice-control-message"
              aria-disabled={controlDisabled}
              onClick={toggleRecording}
            >
              <RecorderIcon
                size={17}
                aria-hidden="true"
                className={isRequesting || isWorking ? "shrink-0 motion-safe:animate-spin" : "shrink-0"}
              />
              {buttonLabel}
            </Button>
            <p id="voice-control-message" role="status" className="mt-2 text-sm font-medium">
              {recording.error ?? controlStatus}
            </p>
            <svg
              viewBox="0 0 180 32"
              aria-hidden="true"
              className={`mt-1 h-8 w-full max-w-44 motion-reduce:hidden ${isRecording ? "text-accent-foreground" : "text-muted-foreground"}`}
            >
              <path ref={waveform} d={silentWaveform} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div className="mt-1 flex min-h-11 flex-wrap items-center justify-center gap-x-3">
              <span className="text-xs tabular-nums text-muted-foreground" role={canCancel ? "timer" : undefined}>
                {canCancel ? `${seconds} / ${recordingLimitMs / 1000} s` : `${recordingLimitMs / 1000} s max`}
              </span>
              {canCancel ? (
                <Button
                  variant="secondary"
                  className="touch-manipulation !border-transparent !bg-transparent !px-2 hover:!bg-accent"
                  onClick={() => {
                    recording.cancel();
                    document.getElementById("voice-record-control")?.focus();
                  }}
                >
                  Cancel recording
                </Button>
              ) : null}
            </div>
          </div>

          <div className="min-w-0 rounded-lg border border-border px-3 py-3.5 text-sm sm:px-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="font-semibold">
                {result ? "Final transcription" : isRecording ? "Live transcription" : "Transcription"}
              </h3>
              {isRecording && recording.previewStatus === "listening" ? (
                <StatusIndicator tone="positive">Live preview</StatusIndicator>
              ) : null}
            </div>
            <div className="mt-2 min-h-[5.5rem] break-words rounded-lg bg-background p-3">
              {result ? (
                <p className="text-base font-medium">{result.transcription || "No speech detected."}</p>
              ) : (isRecording || isWorking) && recording.partial ? (
                <>
                  <p className="text-base font-medium">{recording.partial}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Preview may change before final transcription.</p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  {isWorking ? "Waiting for the final transcript."
                    : livePreviewUnavailable ? "Your recording can still be transcribed when you stop."
                    : isRecording ? recording.previewStatus === "connecting" ? "Connecting live preview…" : "Waiting for speech…"
                    : uploadError ? "No final transcript available."
                    : "No recording to show yet."}
                </p>
              )}
            </div>
            <div role="status">
              {livePreviewUnavailable ? (
                <p className="mt-2 text-xs text-muted-foreground">Live preview unavailable. Recording continues.</p>
              ) : null}
              {result?.status === "no_command" ? (
                <p className="mt-2 text-sm text-muted-foreground">No supported command recognized.</p>
              ) : null}
              {uploadError ? <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">{uploadError}</p> : null}
            </div>
            <p role="status" className="sr-only">
              {command && device ? `${device.name}: ${actions[command.action]}. ${commandStatus}.` : ""}
            </p>
            <p role="status" className="sr-only">
              {command && result.status !== "execution_failed" ? `Latest tracked command: ${trackedStatus}.` : ""}
            </p>
            {command && device ? (
              <div className="mt-3 flex items-start gap-2.5 border-t border-border pt-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <device.icon size={17} aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <h4 className="font-semibold">{device.name}: {actions[command.action]}</h4>
                  <p><StatusIndicator>{commandStatus}</StatusIndicator></p>
                  <p className="text-xs text-muted-foreground">
                    Last reported state: {report?.lastReportedState ? states[report.lastReportedState] : "Unknown"}
                  </p>
                  {result.status !== "execution_failed" ? (
                    <p className="text-xs text-muted-foreground">Latest tracked command: {trackedStatus}</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
          <p className="text-xs font-medium text-muted-foreground">Try saying</p>
          <ul className="flex flex-wrap gap-1.5">
            {examples.map((example) => (
              <li key={example} className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
                “{example}”
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </section>
  );
}
