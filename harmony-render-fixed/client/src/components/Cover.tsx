type CoverProps = {
  gradient: string;
  label: string;
  className?: string;
};

export function coverStyle(source?: string) {
  if (!source) return {};
  return source.startsWith('data:image') || source.startsWith('http')
    ? { backgroundImage: `url("${source}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: source };
}

export function Cover({ gradient, label, className = '' }: CoverProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-[18px] border border-white/10 shadow-lift ${className}`}
      style={coverStyle(gradient)}
      aria-label={label}
    />
  );
}
