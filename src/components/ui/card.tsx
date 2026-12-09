import type { ComponentPropsWithoutRef } from "react";

export function Card({ className = "", ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      className={`rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6 ${className}`}
      {...props}
    />
  );
}
