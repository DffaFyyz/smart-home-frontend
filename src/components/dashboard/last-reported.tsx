interface LastReportedProps {
  timestamp?: string | null;
  fallback: string;
  stale?: boolean;
}

const formatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function LastReported({ timestamp, fallback, stale = false }: LastReportedProps) {
  const date = timestamp ? new Date(timestamp) : null;

  return (
    <p className="text-sm text-muted-foreground">
      {date && Number.isFinite(date.getTime()) ? (
        <>
          {stale ? "Stale reading · " : "Last updated "}
          <time dateTime={timestamp ?? undefined}>{formatter.format(date)}</time>
        </>
      ) : fallback}
    </p>
  );
}
