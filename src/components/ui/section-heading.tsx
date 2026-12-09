interface SectionHeadingProps {
  id: string;
  title: string;
  description: string;
}

export function SectionHeading({ id, title, description }: SectionHeadingProps) {
  return (
    <>
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </>
  );
}
