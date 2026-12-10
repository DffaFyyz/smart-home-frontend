import "@fontsource-variable/geist";
import "./index.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { queryClient } from "./config/react-query";
import { connectMonitoringSocket } from "./config/socket";
import { appName } from "./constants/app";

document.title = appName;

const disconnectMonitoring = connectMonitoringSocket();
import.meta.hot?.dispose(disconnectMonitoring);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
