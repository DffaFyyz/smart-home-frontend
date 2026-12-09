export interface HealthResponse {
  status: "ok";
  uptime: number;
  timestamp: string;
  mqtt: {
    connected: boolean;
  };
}
