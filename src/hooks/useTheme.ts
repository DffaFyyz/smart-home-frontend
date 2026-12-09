import { useState } from "react";

export const useTheme = () => {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );

  const toggleTheme = () => {
    const nextIsDark = !isDark;
    document.documentElement.classList.toggle("dark", nextIsDark);
    setIsDark(nextIsDark);

    try {
      localStorage.setItem("homesync.theme", nextIsDark ? "dark" : "light");
    } catch {
      // Theme switching still works for the current page.
    }
  };

  return { isDark, toggleTheme };
};
