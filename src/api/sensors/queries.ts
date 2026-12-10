import { useQuery } from "@tanstack/react-query";
import apiClient from "@/config/api-client";
import { monitoringQueryOptions } from "@/config/react-query";
import { canPollMonitoring, monitoringPollInterval } from "@/config/socket";
import { Api, sensorsKey } from "@/constants/api";
import { isSensorReadings, type SensorsResponse } from "@/types/sensors";

export const useGetSensors = (live: boolean) =>
  useQuery({
    ...monitoringQueryOptions,
    enabled: live ? false : canPollMonitoring,
    refetchInterval: monitoringPollInterval,
    staleTime: 0,
    queryKey: sensorsKey,
    queryFn: ({ signal }) =>
      apiClient
        .get<SensorsResponse>(Api.sensors, { signal })
        .then(({ data }) => {
          if (
            data?.msg !== "success" ||
            typeof data.mqtt?.connected !== "boolean" ||
            !isSensorReadings(data.data)
          ) {
            throw new Error("Invalid sensor response");
          }
          return data;
        }),
  });
