import { useEffect, useRef, useState } from "react";
import { startVoicePreview, type PreviewStatus } from "@/api/voice/preview";
import { getMonitoringSocket } from "@/config/socket";
import pcmWorkletUrl from "./microphone-pcm.worklet.js?url&no-inline";

const formats = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4;codecs=mp4a.40.2", "audio/mp4"];
const extensions: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
};
export const recordingLimitMs = 9_000;
const maxAudioBytes = 5 * 1024 * 1024;

type RecordingPhase = "idle" | "permission" | "recording" | "finishing";

function microphoneError(error: unknown) {
  switch (error instanceof DOMException ? error.name : undefined) {
    case "NotAllowedError":
    case "SecurityError":
      return "Microphone access denied.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No microphone available.";
    case "NotReadableError":
    case "AbortError":
      return "Microphone busy or unavailable.";
    default:
      return "Recording failed. Try again.";
  }
}

export function useMicrophoneRecording(
  blockedReason: string | null,
  onAudio: (audio: File) => void,
  onLevel: (level: number | null) => void,
) {
  const [phase, setPhase] = useState<RecordingPhase>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [partial, setPartial] = useState<string | null>(null);
  const [previewStatus, setPreviewStatus] = useState<PreviewStatus>("unavailable");
  const session = useRef<{ discard: () => void; stop?: () => void } | null>(null);
  const permissionPending = useRef(false);
  const mounted = useRef(false);

  function cancel() {
    session.current?.discard();
    setPartial(null);
    if (!permissionPending.current) setPhase("idle");
  }

  useEffect(() => {
    mounted.current = true;
    function discardHiddenRecording() {
      if (document.visibilityState !== "hidden" || !session.current) return;
      session.current.discard();
      setPartial(null);
      if (!permissionPending.current) setPhase("idle");
      setError("Recording cancelled when you left this tab.");
    }
    document.addEventListener("visibilitychange", discardHiddenRecording);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", discardHiddenRecording);
      session.current?.discard();
    };
  }, []);

  async function start() {
    if (session.current || permissionPending.current || blockedReason) return;
    setError(null);
    setPartial(null);
    setPreviewStatus("unavailable");
    if (!window.isSecureContext) return setError("Use HTTPS or localhost for microphone access.");
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder?.isTypeSupported !== "function") {
      return setError("This browser does not support microphone recording.");
    }

    const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format));
    if (!mimeType) return setError("This browser has no compatible recording format.");

    const chunks: Blob[] = [];
    let tracks: MediaStreamTrack[] = [];
    let recorder: MediaRecorder | undefined;
    let timer: number | undefined;
    let ticker: number | undefined;
    let recorderDeadline: number | undefined;
    let startedAt = 0;
    let elapsed = 0;
    let stopped = false;
    let context: AudioContext | undefined;
    let source: MediaStreamAudioSourceNode | undefined;
    let processor: AudioWorkletNode | undefined;
    let preview: ReturnType<typeof startVoicePreview> | undefined;
    let completeFlush: (() => void) | undefined;
    let handoff: Promise<void> | undefined;

    const releaseTracks = () => {
      window.clearTimeout(timer);
      window.clearInterval(ticker);
      for (const track of tracks) {
        track.removeEventListener("ended", disconnected);
        track.stop();
      }
      tracks = [];
    };

    function releasePreviewCapture() {
      completeFlush?.();
      if (processor) {
        onLevel(null);
        processor.port.onmessage = processor.onprocessorerror = null;
        processor.port.close();
        processor.disconnect();
        processor = undefined;
      }
      source?.disconnect();
      source = undefined;
      if (context) {
        void context.close().catch(() => {});
        context = undefined;
      }
    }

    async function preparePreview() {
      if (!getMonitoringSocket()?.connected || !window.AudioContext || !window.AudioWorkletNode) return;
      let deadline: number | undefined;
      try {
        // Resume from the click gesture, before waiting on the permission prompt.
        const audioContext = new AudioContext();
        context = audioContext;
        if (!audioContext.audioWorklet || audioContext.sampleRate < 16_000) {
          releasePreviewCapture();
          return;
        }
        await Promise.race([
          Promise.all([audioContext.resume(), audioContext.audioWorklet.addModule(pcmWorkletUrl)]),
          new Promise<void>((_, reject) => {
            deadline = window.setTimeout(() => reject(new Error("Audio setup timed out")), 1_500);
          }),
        ]);
      } catch {
        releasePreviewCapture();
      } finally {
        window.clearTimeout(deadline);
      }
    }

    function attachPreviewCapture(stream: MediaStream) {
      const socket = getMonitoringSocket();
      if (!context || !socket?.connected) {
        releasePreviewCapture();
        return;
      }
      try {
        source = context.createMediaStreamSource(stream);
        processor = new AudioWorkletNode(context, "microphone-pcm", {
          channelCount: 1,
          channelCountMode: "explicit",
          channelInterpretation: "speakers",
          processorOptions: {
            durationMs: recordingLimitMs,
            measureLevel: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          },
        });
        processor.port.onmessage = ({ data }) => {
          if (data === "flushed") completeFlush?.();
          else if (data instanceof ArrayBuffer) preview?.enqueue(data);
          else if (typeof data === "number" && !stopped) onLevel(data);
        };
        processor.onprocessorerror = () => preview?.captureFailed();
        processor.connect(context.destination);
        source.connect(processor);
        preview = startVoicePreview(socket, setPartial, setPreviewStatus, releasePreviewCapture);
      } catch {
        releasePreviewCapture();
        setPreviewStatus("unavailable");
      }
    }

    async function finishPreview() {
      if (!preview) return;
      preview.stopListening();
      const node = processor;
      if (node) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(() => {
            preview?.captureFailed();
          }, 300);
          completeFlush = () => {
            window.clearTimeout(timer);
            completeFlush = undefined;
            resolve();
          };
          try {
            node.port.postMessage("flush");
          } catch {
            preview?.captureFailed();
          }
        });
        releasePreviewCapture();
      }
      await preview.finish();
    }

    const current = {
      discard() {
        if (session.current === current) session.current = null;
        try {
          if (recorder) {
            recorder.ondataavailable = recorder.onerror = recorder.onstop = null;
            if (recorder.state !== "inactive") recorder.stop();
          }
        } catch {
          // Discard still releases the tracks if the recorder has already stopped.
        } finally {
          window.clearTimeout(recorderDeadline);
          preview?.cancel();
          releasePreviewCapture();
          releaseTracks();
          recorder = undefined;
          chunks.length = 0;
        }
      },
      stop() {
        if (session.current !== current || stopped || !recorder) return;
        stopped = true;
        onLevel(null);
        elapsed = performance.now() - startedAt;
        setElapsedMs(elapsed);
        setPhase("finishing");
        try {
          recorder.stop();
          handoff = finishPreview();
          recorderDeadline = window.setTimeout(() => fail("Recording could not be finalized."), 2_000);
        } catch {
          fail("Recording failed. Try again.");
        } finally {
          releaseTracks();
        }
      },
    };

    function fail(message: string) {
      current.discard();
      setPartial(null);
      setPhase("idle");
      setError(message);
    }

    function disconnected() {
      fail("Microphone disconnected.");
    }

    session.current = current;
    permissionPending.current = true;
    setPhase("permission");
    const preparation = preparePreview();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      tracks = stream.getTracks();
      if (session.current !== current) {
        releaseTracks();
        return;
      }
      await preparation;
      if (session.current !== current) return;
      if (!tracks.some((track) => track.kind === "audio" && track.readyState === "live")) {
        return disconnected();
      }
      recorder = new MediaRecorder(stream, { mimeType });
      for (const track of tracks) track.addEventListener("ended", disconnected);
      recorder.onerror = () => fail("Recording failed. Try again.");
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onstop = async () => {
        if (session.current !== current) return;
        window.clearTimeout(recorderDeadline);
        if (!stopped) return disconnected();
        const type = chunks.find((chunk) => chunk.type)?.type || recorder?.mimeType || mimeType;
        const extension = extensions[type.split(";")[0].toLowerCase()];
        if (!extension) return fail("This browser produced an unsupported audio format.");
        const bytes = chunks.reduce((total, chunk) => total + chunk.size, 0);
        if (!bytes || elapsed < 300) return fail("Recording too short. Try again.");
        if (bytes > maxAudioBytes || elapsed >= 10_000) {
          return fail("Recording exceeds the size or duration limit.");
        }
        await handoff;
        if (session.current !== current) return;
        const audio = new File(chunks, `recording.${extension}`, { type });
        current.discard();
        setPhase("idle");
        onAudio(audio);
      };
      recorder.start();
      attachPreviewCapture(stream);
      startedAt = performance.now();
      setElapsedMs(0);
      setPhase("recording");
      ticker = window.setInterval(() => setElapsedMs(performance.now() - startedAt), 100);
      timer = window.setTimeout(current.stop, recordingLimitMs);
    } catch (failure) {
      if (session.current === current) fail(microphoneError(failure));
    } finally {
      permissionPending.current = false;
      // The permission prompt may resolve after the current session was cancelled.
      if (mounted.current && !session.current) setPhase("idle");
    }
  }

  return { phase, elapsedMs, error, partial, previewStatus, start, stop: () => session.current?.stop?.(), cancel };
}
