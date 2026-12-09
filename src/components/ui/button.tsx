import type { ComponentPropsWithoutRef } from "react";

interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: "primary" | "secondary";
}

const variants = {
  primary:
    "border-transparent bg-[var(--action)] text-[color:var(--action-foreground)] hover:bg-[var(--action-hover)]",
  secondary: "border-border bg-card text-foreground hover:bg-accent",
};

export function Button({
  className = "",
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
