import type { ApiDataResponse } from "@/types/api";

export type MotionState = "DETECTED" | "CLEAR";

export interface SensorReading<T> {
  value: T | null;
  lastUpdatedAt: string | null;
}

export type SensorsResponse = ApiDataResponse<{
  temperature: SensorReading<number>;
  humidity: SensorReading<number>;
  motion: SensorReading<MotionState>;
}>;
