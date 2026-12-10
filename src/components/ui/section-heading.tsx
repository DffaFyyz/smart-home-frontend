interface SectionHeadingProps {
  id: string;
  title: string;
}

export function SectionHeading({ id, title }: SectionHeadingProps) {
  return (
    <h2 id={id} className="text-xl font-semibold tracking-tight">
      {title}
    </h2>
  );
}
