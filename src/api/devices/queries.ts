import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useState } from "react";
import apiClient from "@/config/api-client";
import { monitoringQueryOptions } from "@/config/react-query";
import { Api } from "@/constants/api";
import type { ApiErrorResponse } from "@/types/api";
import type {
  DeviceAction,
  DeviceCommandRequest,
  DeviceCommandResponse,
  DeviceId,
  DeviceReport,
  DevicesResponse,
} from "@/types/devices";

const devicesKey = ["devices"] as const;

export async function refreshDevices(queryClient: QueryClient) {
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: devicesKey }, { cancelRefetch: false });

  // An in-flight poll may have read the list before the command settled.
  if (queryClient.isFetching({ queryKey: devicesKey })) await refresh();
  await refresh();
}
const expectedStates = { ON: "ON", OFF: "OFF", OPEN: "OPEN", CLOSE: "CLOSED" };
const deviceActions = {
  light: ["ON", "OFF"],
  fan: ["ON", "OFF"],
  door: ["OPEN", "CLOSE"],
} as const;

const isTimestamp = (value: unknown) =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

function isDeviceReport(report: DeviceReport) {
  if (!report || !Object.prototype.hasOwnProperty.call(deviceActions, report.id)) return false;

  const actions: readonly DeviceAction[] = deviceActions[report.id];
  const { lastReportedState, lastUpdatedAt, lastCommand } = report;
  return (
    (lastReportedState === null
      ? lastUpdatedAt === null
      : actions.some((action) => expectedStates[action] === lastReportedState) &&
        isTimestamp(lastUpdatedAt)) &&
    (lastCommand === null ||
      (!!lastCommand &&
        actions.includes(lastCommand.action) &&
        lastCommand.expectedState === expectedStates[lastCommand.action] &&
        isTimestamp(lastCommand.requestedAt) &&
        ["pending_device_confirmation", "confirmed", "timeout"].includes(lastCommand.status)))
  );
}

export const useGetDevices = () =>
  useQuery({
    ...monitoringQueryOptions,
    queryKey: devicesKey,
    queryFn: ({ signal }) =>
      apiClient
        .get<DevicesResponse>(Api.devices, { signal })
        .then(({ data }) => {
          if (
            data?.msg !== "success" ||
            typeof data.mqtt?.connected !== "boolean" ||
            !Array.isArray(data.data) ||
            data.data.length !== 3 ||
            !data.data.every(isDeviceReport) ||
            new Set(data.data.map(({ id }) => id)).size !== 3
          ) {
            throw new Error("Invalid device list response");
          }
          return data;
        }),
  });

export function useSendDeviceCommand(device: DeviceId) {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<"accepted" | Error | null>(null);
  const mutation = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async (action: DeviceAction) => {
      const payload: DeviceCommandRequest = { action, source: "dashboard" };
      const response = await apiClient.post<DeviceCommandResponse>(
        `${Api.devices}/${device}/command`,
        payload,
      );
      const { data } = response;
      if (
        response.status !== 202 ||
        data?.msg !== "success" ||
        data.data?.device !== device ||
        data.data.action !== action ||
        data.data.source !== payload.source ||
        data.data.status !== "pending_device_confirmation"
      ) {
        throw new Error("Invalid command response");
      }
    },
    onMutate: () => setResult(null),
    onSuccess: () => setResult("accepted"),
    onError: (error) => setResult(error),
    onSettled: () => refreshDevices(queryClient),
  });

  return { ...mutation, result };
}

export function getDeviceCommandError(error: Error) {
  if (!isAxiosError<ApiErrorResponse>(error)) {
    return "The backend returned an unexpected command response. The command may still have run.";
  }

  switch (error.response?.status) {
    case 400:
    case 413:
    case 415:
      return "The backend rejected this command.";
    case 404:
      return "This device is not supported by the backend.";
    case 409:
      return "The backend already had a command pending for this device.";
    case 502:
      return "The backend could not verify that the command was sent to MQTT.";
    case 503:
      return "The MQTT broker was unavailable when the command was submitted.";
  }

  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return "The command request timed out. The command may still have run.";
  }
  return error.response
    ? "The backend could not confirm receipt. The command may still have run."
    : "No response from the backend. The command may still have run.";
}
