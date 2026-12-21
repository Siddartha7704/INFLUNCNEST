import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ compact = false }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      className={`btn-magic group relative inline-flex items-center gap-2 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/30 bg-white/75 dark:bg-[#18392E]/70 backdrop-blur-md text-xs font-bold text-[#18392E] dark:text-[#F8FAFC] hover:border-[#64952B] dark:hover:border-[#A3E635] shadow-sm ${
        compact ? 'p-2' : 'px-3.5 py-2'
      }`}
    >
      <span className="relative flex items-center justify-center w-4 h-4">
        {isDark ? (
          <Sun className="w-4 h-4 text-[#D6FF78] group-hover:rotate-45 transition-transform duration-300" />
        ) : (
          <Moon className="w-4 h-4 text-[#64952B] group-hover:-rotate-12 transition-transform duration-300" />
        )}
      </span>
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
