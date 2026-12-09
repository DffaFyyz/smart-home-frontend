import { useQuery } from "@tanstack/react-query";
import apiClient from "@/config/api-client";
import { Api } from "@/constants/api";
import type { HealthResponse } from "@/types/health";

export const useGetHealth = () =>
  useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) =>
      apiClient
        .get<HealthResponse>(Api.health, { signal })
        .then((response) => response.data),
  });
