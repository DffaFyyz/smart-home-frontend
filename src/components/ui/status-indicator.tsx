import type { ReactNode } from "react";

interface StatusIndicatorProps {
  children: ReactNode;
  tone?: "neutral" | "positive";
}

export function StatusIndicator({ children, tone = "neutral" }: StatusIndicatorProps) {
  const color = tone === "positive" ? "text-accent-foreground" : "text-muted-foreground";

  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium ${color}`}>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}
