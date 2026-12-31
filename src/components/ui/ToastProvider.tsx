import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
}

interface ToastContextValue {
  showToast: (
    message: string,
    options?: { variant?: ToastVariant; action?: ToastAction; durationMs?: number },
  ) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      options?: { variant?: ToastVariant; action?: ToastAction; durationMs?: number },
    ) => {
      const id = nextToastId++;
      const variant = options?.variant ?? 'success';
      const durationMs = options?.durationMs ?? (options?.action ? 6000 : 3200);

      setToasts((prev) => [...prev.slice(-2), { id, message, variant, action: options?.action }]);

      window.setTimeout(() => {
        dismiss(id);
      }, durationMs);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed inset-x-0 top-16 z-[1200] flex flex-col items-center gap-2 px-4 md:top-auto md:bottom-6 md:items-end"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ y: 20, opacity: 0, scale: 0.94 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 12, opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className={`pointer-events-auto flex w-full max-w-sm items-center gap-2.5 rounded-2xl border-[1.5px] px-3.5 py-2.5 text-xs font-semibold shadow-ticket ${
                toast.variant === 'error'
                  ? 'border-[#1B1917] bg-[#F5DEDE] text-[#6E1C1C] dark:border-[#DF6B6B]/60 dark:bg-[#331B1B] dark:text-[#F5DEDE]'
                  : toast.variant === 'info'
                    ? 'border-[#1B1917] bg-[#FFFDF8] text-[#1B1917] dark:border-[#F3EDE2]/30 dark:bg-[#262F2B] dark:text-[#F3EDE2]'
                    : 'border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] dark:border-[#4EA882]/60 dark:bg-[#1E3B2E] dark:text-[#F3EDE2]'
              }`}
            >
              {toast.variant === 'error' ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#A63232] dark:text-[#DF6B6B]" />
              ) : toast.variant === 'info' ? (
                <Info className="h-4 w-4 shrink-0 text-[#B87414] dark:text-[#E5A93D]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5A93D]" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    void toast.action?.onClick();
                    dismiss(toast.id);
                  }}
                  className="shrink-0 cursor-pointer rounded-lg border border-current/30 bg-[#FFFDF8] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#1B1917] uppercase transition hover:bg-[#F4EFE4] active:scale-95"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-lg p-1 opacity-70 transition hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
