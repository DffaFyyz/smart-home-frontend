import { useQuery } from "@tanstack/react-query";
import apiClient from "@/config/api-client";
import { monitoringQueryOptions } from "@/config/react-query";
import { Api } from "@/constants/api";
import type { HealthResponse } from "@/types/health";

export const useGetHealth = () =>
  useQuery({
    ...monitoringQueryOptions,
    queryKey: ["health"],
    queryFn: ({ signal }) =>
      apiClient
        .get<HealthResponse>(Api.health, { signal })
        .then(({ data }) => {
          if (data?.status !== "ok" || typeof data.mqtt?.connected !== "boolean") {
            throw new Error("Invalid health response");
          }
          return data;
        }),
    select: ({ status, mqtt }) => ({ status, mqtt }),
  });
