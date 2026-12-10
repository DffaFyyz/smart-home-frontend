import { useEffect, useState } from "react";
import { House } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import { appName } from "@/constants/app";

const navigation = [
  { href: "#overview", label: "Overview" },
  { href: "#voice-assistant", label: "Voice assistant" },
  { href: "#devices", label: "Devices" },
];

export default function Navbar() {
  const [hash, setHash] = useState(() => window.location.hash);
  const activeHref =
    navigation.find(({ href }) => href === hash)?.href ?? "#overview";

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash);
    // On a direct link, the target does not exist until React renders it.
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    window.addEventListener("hashchange", updateHash);
    return () => window.removeEventListener("hashchange", updateHash);
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card">
      <nav
        aria-label="Main navigation"
        className="page-container grid grid-cols-[1fr_auto] items-center gap-x-3 py-2 md:min-h-[4.5rem] md:grid-cols-[1fr_auto_1fr]"
      >
        <a
          href="#overview"
          className="inline-flex min-h-11 items-center gap-2.5 justify-self-start rounded-lg text-lg font-semibold tracking-tight"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
            <House aria-hidden="true" size={19} />
          </span>
          {appName}
        </a>
        <ul className="col-span-2 mt-2 flex gap-1 border-t border-border pt-2 md:col-span-1 md:mt-0 md:gap-2 md:border-0 md:pt-0">
          {navigation.map(({ href, label }) => (
            <li key={href} className="flex-1 md:flex-none">
              <a
                href={href}
                aria-current={href === activeHref ? "location" : undefined}
                className="flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg px-2 text-sm font-medium text-muted-foreground hover:bg-background hover:text-foreground aria-[current=location]:bg-accent aria-[current=location]:text-accent-foreground sm:px-4"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="col-start-2 row-start-1 justify-self-end md:col-start-3">
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
