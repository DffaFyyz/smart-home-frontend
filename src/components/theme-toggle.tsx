import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";

export default function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();
  const Icon = isDark ? Sun : Moon;
  const label = isDark ? "Light mode" : "Dark mode";

  return (
    <Button
      variant="secondary"
      aria-label={`Switch to ${label.toLowerCase()}`}
      onClick={toggleTheme}
    >
      <Icon aria-hidden="true" size={16} />
      <span className="hidden w-[4.5rem] text-left sm:block">{label}</span>
    </Button>
  );
}
