import type { ApiDataResponse } from "@/types/api";

export type MotionState = "DETECTED" | "CLEAR";

export interface SensorReading<T> {
  value: T | null;
  lastUpdatedAt: string | null;
}

export interface SensorReadings {
  temperature: SensorReading<number>;
  humidity: SensorReading<number>;
  motion: SensorReading<MotionState>;
}

export type SensorsResponse = ApiDataResponse<SensorReadings>;

export type SensorUpdate = {
  [Sensor in keyof SensorReadings]: {
    sensor: Sensor;
    reading: SensorReadings[Sensor];
  };
}[keyof SensorReadings];

const sensorValues = {
  temperature: Number.isFinite,
  humidity: (value: unknown) => typeof value === "number" && value >= 0 && value <= 100,
  motion: (value: unknown) => value === "DETECTED" || value === "CLEAR",
};

export function isSensorReading(sensor: keyof SensorReadings, reading?: SensorReading<unknown>) {
  if (!reading || typeof sensor !== "string" || !Object.prototype.hasOwnProperty.call(sensorValues, sensor)) {
    return false;
  }
  const { value, lastUpdatedAt } = reading;
  return value === null
    ? lastUpdatedAt === null
    : sensorValues[sensor](value) &&
        typeof lastUpdatedAt === "string" &&
        Number.isFinite(Date.parse(lastUpdatedAt));
}

export const isSensorReadings = (readings: SensorReadings) =>
  isSensorReading("temperature", readings?.temperature) &&
  isSensorReading("humidity", readings?.humidity) &&
  isSensorReading("motion", readings?.motion);
