export function Illustration({
  svg,
  label,
  className,
}: {
  svg: string
  label: string
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`illustration block ${className ?? ''}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
