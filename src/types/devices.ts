import type { ApiDataResponse } from "@/types/api";

export type DeviceId = "light" | "fan" | "door";
export type DeviceAction = "ON" | "OFF" | "OPEN" | "CLOSE";
export type DeviceState = "ON" | "OFF" | "OPEN" | "CLOSED";

export interface DeviceCommand {
  action: DeviceAction;
  expectedState: DeviceState;
  requestedAt: string;
  status: "pending_device_confirmation" | "confirmed" | "timeout";
}

export interface DeviceReport {
  id: DeviceId;
  lastReportedState: DeviceState | null;
  lastUpdatedAt: string | null;
  lastCommand: DeviceCommand | null;
}

export type DevicesResponse = ApiDataResponse<DeviceReport[]>;

const expectedStates = { ON: "ON", OFF: "OFF", OPEN: "OPEN", CLOSE: "CLOSED" };
const deviceActions = {
  light: ["ON", "OFF"],
  fan: ["ON", "OFF"],
  door: ["OPEN", "CLOSE"],
} as const;

const isTimestamp = (value: unknown) =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

export function isDeviceReport(report: DeviceReport) {
  if (typeof report?.id !== "string" || !Object.prototype.hasOwnProperty.call(deviceActions, report.id)) {
    return false;
  }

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

export const isDeviceList = (devices: DeviceReport[]) =>
  Array.isArray(devices) &&
  devices.length === 3 &&
  devices.every(isDeviceReport) &&
  new Set(devices.map(({ id }) => id)).size === 3;

export interface DeviceCommandRequest {
  action: DeviceAction;
  source: "dashboard";
}

export interface DeviceCommandResponse {
  msg: "success";
  data: DeviceCommandRequest & {
    device: DeviceId;
    status: "pending_device_confirmation";
  };
}
