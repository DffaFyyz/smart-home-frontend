import { useQuery } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import apiClient from "@/config/api-client";
import { monitoringQueryOptions } from "@/config/react-query";
import { Api } from "@/constants/api";
import type { ApiErrorResponse } from "@/types/api";
import type { SensorsResponse } from "@/types/sensors";

export const useGetSensors = () =>
  useQuery<SensorsResponse, AxiosError<ApiErrorResponse>>({
    ...monitoringQueryOptions,
    queryKey: ["sensors"],
    queryFn: ({ signal }) =>
      apiClient
        .get<SensorsResponse>(Api.sensors, { signal })
        .then((response) => response.data),
  });
