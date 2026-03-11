/**
 * Reusable empty state: icon, title, description, primary action. DRY for all list screens.
 */
interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel: string;
  onAction: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-12 text-center dark:border-slate-600 dark:bg-slate-800/30">
      <p className="text-lg font-medium text-slate-700 dark:text-slate-300">
        {title}
      </p>
      {description && (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-600 dark:hover:bg-slate-500"
      >
        {actionLabel}
      </button>
    </div>
  );
}
