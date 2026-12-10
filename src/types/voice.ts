import type { ApiErrorResponse } from "@/types/api";
import type { DeviceAction, DeviceId } from "@/types/devices";

export type VoiceHealth =
  | { reachable: true; modelReady: true; modelStatus: "ready" }
  | { reachable: true; modelReady: false; modelStatus: "loading" | "unavailable" };

export interface VoiceHealthResponse {
  msg: "success";
  data: VoiceHealth;
}

export interface VoiceHealthError extends ApiErrorResponse {
  data?: { reachable: false; modelReady: false; modelStatus: "unreachable" };
}

export interface RecognizedCommand {
  device: DeviceId;
  action: DeviceAction;
}

interface RecognizedResult {
  transcription: string;
  command: RecognizedCommand;
  source: "voice";
}

export type VoiceCommandResult =
  | { transcription: string; command: null; status: "no_command" }
  | (RecognizedResult & { status: "pending_device_confirmation" });

export interface VoiceCommandResponse {
  msg: "success";
  data: VoiceCommandResult;
}

export type VoiceExecutionFailure = RecognizedResult & { status: "execution_failed" };
export type VoiceCommandError = ApiErrorResponse & { data?: VoiceExecutionFailure };

export type VoiceSession = { sessionId: string };
type VoiceFailure = { ok: false; statusCode: number; msg: string };
type VoiceAck<T extends VoiceSession = VoiceSession> = (reply: ({ ok: true } & T) | VoiceFailure) => void;

export interface VoiceClientEvents {
  "voice:start": (payload: { format: "pcm_s16le_16000_mono" }, ack: VoiceAck) => void;
  "voice:chunk": (payload: VoiceSession & { sequence: number; pcm: ArrayBuffer },
    ack: VoiceAck<VoiceSession & { sequence: number }>) => void;
  "voice:stop": (payload: VoiceSession,
    ack: VoiceAck<VoiceSession & { drain: "drained" | "busy" | "uncertain" }>) => void;
  "voice:cancel": (payload: VoiceSession, ack: VoiceAck) => void;
}

export interface VoiceServerEvents {
  "voice:partial": (event: VoiceSession & { sequence: number; transcription: string; isFinal: false }) => void;
  "voice:error": (event: VoiceSession & { statusCode: number; msg: string; terminal: boolean }) => void;
}
