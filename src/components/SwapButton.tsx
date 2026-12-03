import { cn } from '../utils/cn';

interface SwapButtonProps {
  onSwap: () => void;
  disabled?: boolean;
}

export function SwapButton({ onSwap, disabled = false }: SwapButtonProps) {
  return (
    <button
      type="button"
      onClick={onSwap}
      disabled={disabled}
      className={cn(
        'group relative z-10 flex h-11 w-11 items-center justify-center rounded-full',
        'border-4 border-white bg-slate-950 text-white shadow-md shadow-slate-900/15',
        'outline-none transition duration-200',
        'hover:-translate-y-0.5 hover:bg-teal-600 hover:shadow-lg hover:shadow-teal-600/20',
        'focus-visible:ring-4 focus-visible:ring-teal-200',
        'active:translate-y-0 active:scale-95',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:bg-slate-950',
      )}
      aria-label="Swap source and target currencies"
      title="Swap currencies"
    >
      <svg
        className="h-5 w-5 transition-transform duration-300 group-hover:rotate-180"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
        />
      </svg>
    </button>
  );
}
