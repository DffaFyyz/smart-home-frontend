import { useQuery } from "@tanstack/react-query";
import apiClient from "@/config/api-client";
import { monitoringQueryOptions } from "@/config/react-query";
import { Api } from "@/constants/api";
import type { SensorReading, SensorsResponse } from "@/types/sensors";

function isValidReading(
  reading: SensorReading<unknown> | undefined,
  isValidValue: (value: unknown) => boolean,
) {
  if (!reading) return false;
  const { value, lastUpdatedAt } = reading;
  return value === null
    ? lastUpdatedAt === null
    : isValidValue(value) &&
        typeof lastUpdatedAt === "string" &&
        Number.isFinite(Date.parse(lastUpdatedAt));
}

export const useGetSensors = () =>
  useQuery({
    ...monitoringQueryOptions,
    queryKey: ["sensors"],
    queryFn: ({ signal }) =>
      apiClient
        .get<SensorsResponse>(Api.sensors, { signal })
        .then(({ data }) => {
          const readings = data?.data;
          if (
            data?.msg !== "success" ||
            typeof data.mqtt?.connected !== "boolean" ||
            !isValidReading(readings?.temperature, Number.isFinite) ||
            !isValidReading(readings?.humidity, (value) =>
              typeof value === "number" && value >= 0 && value <= 100) ||
            !isValidReading(readings?.motion, (value) => value === "DETECTED" || value === "CLEAR")
          ) {
            throw new Error("Invalid sensor response");
          }
          return data;
        }),
  });
