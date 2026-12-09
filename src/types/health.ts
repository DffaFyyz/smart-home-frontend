import type { MqttStatus } from "@/types/api";

export interface HealthResponse {
  status: "ok";
  uptime: number;
  timestamp: string;
  mqtt: MqttStatus;
}
