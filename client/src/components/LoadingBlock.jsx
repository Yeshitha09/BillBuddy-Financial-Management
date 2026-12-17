export default function LoadingBlock({ label = 'Loading…', rows = 3 }) {
  return (
    <div className="loading-block" role="status" aria-live="polite" aria-label={label}>
      <p className="muted loading-block-label">{label}</p>
      <div className="skeleton-stack">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="skeleton-row" style={{ width: `${88 - index * 8}%` }} />
        ))}
      </div>
    </div>
  );
}
