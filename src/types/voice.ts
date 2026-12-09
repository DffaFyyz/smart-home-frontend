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
