import { X } from 'lucide-react';

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
  variant = 'modal',
}) {
  if (!open) return null;

  if (variant === 'drawer') {
    return (
      <div className="fixed inset-0 z-50 flex justify-end bg-[#061F20]/65 backdrop-blur-sm">
        <div className="fixed inset-0" onClick={onClose} />
        <div className="relative z-10 w-full max-w-xl h-full bg-[#ECF8D7]/90 dark:bg-[#061F20]/90 backdrop-blur-xl border-l border-[#18392E]/20 dark:border-[#A3E635]/25 shadow-2xl flex flex-col animate-slide-in-right">
          <div className="flex items-start justify-between px-6 py-5 bg-[#18392E] dark:bg-[#061F20]/95 text-[#F8FAFC] border-b border-[#A3E635]/25">
            <div>
              <h3 className="text-lg font-bold">{title}</h3>
              {subtitle && <p className="text-xs text-[#B8D4C8] mt-0.5">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#B8D4C8] hover:text-[#D6FF78] hover:bg-white/10 transition"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-6 flex-1 overflow-y-auto">{children}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061F20]/65 backdrop-blur-sm">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className={`relative z-10 w-full ${maxWidth} bg-white/90 dark:bg-[#18392E]/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-[#18392E]/20 dark:border-[#A3E635]/30 overflow-hidden animate-fade-up`}
      >
        <div className="flex items-start justify-between px-6 py-4 bg-[#18392E] dark:bg-[#061F20]/95 text-[#F8FAFC] border-b border-[#A3E635]/25">
          <div>
            <h3 className="text-lg font-bold">{title}</h3>
            {subtitle && <p className="text-xs text-[#B8D4C8] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#B8D4C8] hover:text-[#D6FF78] hover:bg-white/10 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
