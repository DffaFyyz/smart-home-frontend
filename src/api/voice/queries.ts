import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { refreshDevices } from "@/api/devices/queries";
import apiClient from "@/config/api-client";
import { monitoringQueryOptions } from "@/config/react-query";
import { Api } from "@/constants/api";
import type {
  VoiceCommandError,
  VoiceCommandResponse,
  VoiceExecutionFailure,
  VoiceHealthError,
  VoiceHealthResponse,
} from "@/types/voice";

export const useGetVoiceHealth = (enabled: boolean) =>
  useQuery({
    ...monitoringQueryOptions,
    enabled,
    queryKey: ["voice", "health"],
    refetchInterval: 5_000,
    queryFn: async ({ signal }) => {
      try {
        const { data } = await apiClient.get<VoiceHealthResponse>(Api.voiceHealth, {
          signal,
          timeout: 35_000,
        });
        const health = data?.data;
        if (
          data?.msg !== "success" ||
          health?.reachable !== true ||
          !["ready", "loading", "unavailable"].includes(health.modelStatus) ||
          health.modelReady !== (health.modelStatus === "ready")
        ) {
          throw new Error("Invalid speech health response");
        }
        return health.modelStatus;
      } catch (error) {
        const response = isAxiosError<VoiceHealthError>(error) ? error.response : undefined;
        const health = response?.data?.data;
        if (
          (response?.status === 503 || response?.status === 504) &&
          health?.modelStatus === "unreachable" &&
          health.reachable === false &&
          health.modelReady === false
        ) {
          return "unavailable";
        }
        throw error;
      }
    },
  });

function hasRecognizedCommand(data: VoiceCommandResponse["data"] | VoiceExecutionFailure) {
  const command = data.command;
  if (typeof data.transcription !== "string" || !data.transcription.trim() || !command) {
    return false;
  }
  return command.device === "door"
    ? command.action === "OPEN" || command.action === "CLOSE"
    : (command.device === "light" || command.device === "fan") &&
        (command.action === "ON" || command.action === "OFF");
}

function getUploadFailure(error: unknown) {
  const response = isAxiosError<VoiceCommandError>(error) ? error.response : undefined;
  const data = response?.data?.data;
  const apiMessage = response?.data?.msg;
  const result =
    data?.status === "execution_failed" && data.source === "voice" && hasRecognizedCommand(data)
      ? data
      : undefined;
  let message = "Delivery uncertain. Check the device state.";

  switch (response?.status) {
    case 400:
      message = "Recording rejected. Try again.";
      break;
    case 409:
      message = result ? "Device already has a pending command." : "Speech service busy. Try again.";
      break;
    case 413:
      message = "Recording exceeds the size or duration limit.";
      break;
    case 415:
      message = "Audio format rejected.";
      break;
    case 422:
      message = "Audio could not be read. Try again.";
      break;
    case 502:
      if (!result && typeof apiMessage === "string" && apiMessage.startsWith("Speech service")) {
        message = "Transcription failed. Try again.";
      }
      break;
    case 503:
      if (result) {
        message = "Command not sent. MQTT broker disconnected.";
      } else if (apiMessage === "Speech service is unreachable" || apiMessage === "Speech model is not ready") {
        message = "Speech service unavailable.";
      }
      break;
    case 504:
      if (apiMessage === "Speech service request timed out") {
        message = "Speech service timed out. Try again.";
      }
      break;
  }

  return { message, result };
}

export function useSendVoiceCommand() {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    networkMode: "always",
    gcTime: 0,
    mutationFn: async (upload: { audio: File | null }) => {
      const form = new FormData();
      if (!upload.audio) throw new Error("Recording missing");
      form.append("audio", upload.audio);
      // TanStack Query retains mutation variables; release the file from them.
      upload.audio = null;
      try {
        const { data, status } = await apiClient.post<VoiceCommandResponse>(Api.voiceCommand, form, {
          headers: { "Content-Type": undefined },
          timeout: 45_000,
        });
        const result = data?.data;
        if (
          data?.msg === "success" &&
          typeof result?.transcription === "string" &&
          ((status === 200 && result.status === "no_command" && result.command === null) ||
            (status === 202 &&
              result.status === "pending_device_confirmation" &&
              result.source === "voice" &&
              hasRecognizedCommand(result)))
        ) {
          return { result, message: null };
        }
        return getUploadFailure(null);
      } catch (error) {
        // Axios errors can retain the multipart body. Keep only the UI result.
        return getUploadFailure(error);
      }
    },
    onSettled: (outcome) => {
      if (outcome?.result?.command || (outcome?.message && !outcome.result)) {
        void refreshDevices(queryClient);
      }
    },
  });
}
