export default function RefreshIndicator({ active, label = 'Actualisation…' }: { active: boolean; label?: string }) {
  if (!active) return null;

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400"
      role="status"
      aria-live="polite"
    >
      <svg
        className="h-3.5 w-3.5 animate-spin"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-6.2-8.55" />
      </svg>
      {label}
    </span>
  );
}
