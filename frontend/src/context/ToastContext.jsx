import { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => removeToast(id), 4500);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const isError = t.type === 'error';
          const isInfo = t.type === 'info';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto animate-slide-in-right flex items-start gap-3 p-4 rounded-2xl border shadow-2xl backdrop-blur-xl ${
                isError
                  ? 'bg-rose-50/95 dark:bg-rose-950/90 border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-100'
                  : isInfo
                  ? 'bg-white/90 dark:bg-[#18392E]/95 border-[#64952B]/35 dark:border-[#A3E635]/40 text-[#18392E] dark:text-[#F8FAFC]'
                  : 'bg-[#ECF8D7]/95 dark:bg-[#18392E]/95 border-[#64952B]/45 dark:border-[#A3E635]/50 text-[#18392E] dark:text-[#F8FAFC]'
              }`}
            >
              {isError ? (
                <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              ) : isInfo ? (
                <Info className="w-5 h-5 text-[#64952B] dark:text-[#A3E635] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#64952B] dark:text-[#A3E635] shrink-0 mt-0.5" />
              )}
              <p className="text-xs font-semibold leading-relaxed flex-1">{t.message}</p>
              <button
                onClick={() => removeToast(t.id)}
                className="p-1 rounded-lg opacity-60 hover:opacity-100 transition"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
