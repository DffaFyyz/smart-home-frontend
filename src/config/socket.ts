import { io, type Socket } from "socket.io-client";
import { monitoringQueryOptions, queryClient } from "@/config/react-query";
import { runtimeConfig } from "@/config/runtime";
import { devicesKey, sensorsKey } from "@/constants/api";
import type { MqttStatus } from "@/types/api";
import {
  isDeviceList,
  isDeviceReport,
  type DeviceReport,
  type DevicesResponse,
} from "@/types/devices";
import {
  isSensorReading,
  isSensorReadings,
  type SensorReadings,
  type SensorsResponse,
  type SensorUpdate,
} from "@/types/sensors";
import type { VoiceClientEvents, VoiceServerEvents } from "@/types/voice";

type Revision = { instanceId: string; revision: number };
type Snapshot = Revision & { devices: DeviceReport[]; sensors: SensorReadings; mqtt: MqttStatus };
type SocketStatus = "Connecting" | "Reconnecting" | "Polling" | "Live";

interface ServerEvents extends VoiceServerEvents {
  "system:snapshot": (event: Snapshot) => void;
  "device:updated": (event: Revision & { device: DeviceReport }) => void;
  "sensor:updated": (event: Revision & SensorUpdate) => void;
  "mqtt:status": (event: Revision & { mqtt: MqttStatus }) => void;
}

let status: SocketStatus = "Connecting";
const listeners = new Set<() => void>();
let monitoringSocket: Socket<ServerEvents, VoiceClientEvents> | undefined;

export const getMonitoringSocket = () => monitoringSocket;
export const getSocketStatus = () => status;
export const canPollMonitoring = () => status !== "Live";
export const monitoringPollInterval = () => canPollMonitoring() && monitoringQueryOptions.refetchInterval;
export function subscribeSocketStatus(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setStatus(next: SocketStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

const isRevision = (event: Revision) =>
  typeof event?.instanceId === "string" && event.instanceId.length > 0 &&
  Number.isSafeInteger(event.revision) && event.revision >= 0;

const isMqttStatus = (mqtt: MqttStatus) => typeof mqtt?.connected === "boolean";

// The entry point owns one connection per tab, independently of React's effects.
export function connectMonitoringSocket() {
  const origin = new URL(runtimeConfig.apiBaseUrl, window.location.href).origin;
  const socket: Socket<ServerEvents, VoiceClientEvents> = io(origin, {
    path: "/socket.io/",
    autoConnect: false,
    timeout: 5_000,
  });
  monitoringSocket = socket;
  let baseline: Revision | undefined;
  let snapshotTimer: ReturnType<typeof setTimeout> | undefined;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  function reconnectForSnapshot() {
    socket.disconnect();
    setStatus("Polling");
    if (reconnectTimer !== undefined) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      socket.connect();
    }, 2_000);
  }

  function onConnect() {
    // Socket.IO can flush buffered events before emitting "connect".
    if (socket.connected && !baseline) {
      snapshotTimer = setTimeout(reconnectForSnapshot, 5_000);
    }
  }

  function onDisconnect(reason: Socket.DisconnectReason) {
    baseline = undefined;
    clearTimeout(snapshotTimer);
    setStatus("Reconnecting");
    // A server-initiated disconnect does not auto-reconnect.
    if (reason === "io server disconnect") reconnectForSnapshot();
  }

  function onConnectError() {
    setStatus("Polling");
    if (!socket.active) reconnectForSnapshot();
  }

  function onSnapshot(event: Snapshot) {
    if (!socket.connected || baseline) return;
    if (!isRevision(event) || !isDeviceList(event.devices) ||
        !isSensorReadings(event.sensors) || !isMqttStatus(event.mqtt)) {
      reconnectForSnapshot();
      return;
    }
    clearTimeout(snapshotTimer);
    const { instanceId, revision, devices, sensors, mqtt } = event;
    baseline = { instanceId, revision };
    status = "Live";

    // TanStack cancels synchronously and Axios consumes its AbortSignal.
    // Unversioned REST responses must not commit after these cache writes.
    void queryClient.cancelQueries({ queryKey: devicesKey });
    void queryClient.cancelQueries({ queryKey: sensorsKey });
    queryClient.setQueryData<DevicesResponse>(devicesKey, { msg: "success", data: devices, mqtt });
    queryClient.setQueryData<SensorsResponse>(sensorsKey, { msg: "success", data: sensors, mqtt });
    listeners.forEach((listener) => listener());
  }

  function applyUpdate(event: Revision, update: () => boolean) {
    if (!socket.connected) return;
    if (!baseline || !isRevision(event) || event.instanceId !== baseline.instanceId) {
      reconnectForSnapshot();
      return;
    }
    if (event.revision <= baseline.revision) return;
    if (event.revision !== baseline.revision + 1 || !update()) {
      reconnectForSnapshot();
      return;
    }
    baseline.revision = event.revision;
  }

  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  socket.on("connect_error", onConnectError);
  socket.on("system:snapshot", onSnapshot);
  socket.on("device:updated", (event) => applyUpdate(event, () => {
    if (!isDeviceReport(event.device)) return false;
    queryClient.setQueryData<DevicesResponse>(devicesKey, (current) => current && ({
      ...current,
      data: current.data.map((device) => device.id === event.device.id ? event.device : device),
    }));
    return true;
  }));
  socket.on("sensor:updated", (event) => applyUpdate(event, () => {
    if (!isSensorReading(event.sensor, event.reading)) return false;
    queryClient.setQueryData<SensorsResponse>(sensorsKey, (current) => current && ({
      ...current,
      data: { ...current.data, [event.sensor]: event.reading },
    }));
    return true;
  }));
  socket.on("mqtt:status", (event) => applyUpdate(event, () => {
    if (!isMqttStatus(event.mqtt)) return false;
    queryClient.setQueryData<DevicesResponse>(devicesKey, (current) =>
      current && { ...current, mqtt: event.mqtt });
    queryClient.setQueryData<SensorsResponse>(sensorsKey, (current) =>
      current && { ...current, mqtt: event.mqtt });
    return true;
  }));
  socket.connect();

  return () => {
    clearTimeout(snapshotTimer);
    clearTimeout(reconnectTimer);
    socket.disconnect();
    socket.removeAllListeners();
    if (monitoringSocket === socket) monitoringSocket = undefined;
    setStatus("Connecting");
  };
}
