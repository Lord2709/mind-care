export function Spinner({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-block rounded-full border-2 border-current border-r-transparent animate-spin ${className}`}
      style={{ width: size, height: size }}
      aria-label="Loading"
    />
  );
}
