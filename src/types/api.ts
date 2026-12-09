export interface MqttStatus {
  connected: boolean;
}

export interface ApiDataResponse<T> {
  msg: "success";
  data: T;
  mqtt: MqttStatus;
}

export interface ApiErrorResponse {
  status: "fail" | "error";
  msg: string;
}
