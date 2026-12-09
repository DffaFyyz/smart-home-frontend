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
