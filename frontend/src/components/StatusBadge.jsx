const STYLES = {
  OPEN: 'bg-[#64952B]/12 dark:bg-[#A3E635]/15 text-[#18392E] dark:text-[#D6FF78] border-[#64952B]/30 dark:border-[#A3E635]/35',
  IN_PROGRESS: 'bg-amber-500/12 text-amber-800 dark:text-[#F4FFB0] border-amber-500/35',
  ACTIVE: 'bg-[#64952B]/15 dark:bg-[#A3E635]/18 text-[#18392E] dark:text-[#D6FF78] border-[#64952B]/40 dark:border-[#A3E635]/45',
  INVITED: 'bg-[#B4E4AE]/50 dark:bg-[#18392E] text-[#18392E] dark:text-[#C8FA4E] border-[#64952B]/35 dark:border-[#A3E635]/35',
  APPLIED: 'bg-[#C8FA4E]/35 dark:bg-[#A3E635]/20 text-[#18392E] dark:text-[#D6FF78] border-[#64952B]/40 dark:border-[#A3E635]/45',
  PENDING: 'bg-slate-500/10 text-[#3A5D4D] dark:text-[#B8D4C8] border-[#18392E]/20 dark:border-white/15',
  SUBMITTED: 'bg-[#C8FA4E]/35 dark:bg-[#A3E635]/20 text-[#18392E] dark:text-[#F4FFB0] border-[#64952B]/45 dark:border-[#A3E635]/50',
  REVISION_REQUESTED: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/35',
  APPROVED: 'bg-emerald-500/15 dark:bg-[#A3E635]/20 text-emerald-900 dark:text-[#D6FF78] border-emerald-600/35 dark:border-[#A3E635]/45',
  COMPLETED: 'bg-emerald-500/15 dark:bg-[#A3E635]/20 text-emerald-900 dark:text-[#D6FF78] border-emerald-600/35 dark:border-[#A3E635]/45',
  VERIFIED: 'bg-emerald-500/15 dark:bg-[#A3E635]/20 text-emerald-900 dark:text-[#D6FF78] border-emerald-600/35 dark:border-[#A3E635]/45',
  RESOLVED: 'bg-emerald-500/15 dark:bg-[#A3E635]/20 text-emerald-900 dark:text-[#D6FF78] border-emerald-600/35 dark:border-[#A3E635]/45',
  DISPUTED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  REJECTED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  CANCELLED: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25',
  DEPOSIT: 'bg-[#64952B]/15 dark:bg-[#A3E635]/18 text-[#18392E] dark:text-[#D6FF78] border-[#64952B]/35 dark:border-[#A3E635]/40',
  ESCROW_LOCK: 'bg-amber-500/15 text-amber-800 dark:text-[#F4FFB0] border-amber-500/35',
  MILESTONE_RELEASE: 'bg-emerald-500/15 dark:bg-[#A3E635]/20 text-emerald-900 dark:text-[#D6FF78] border-emerald-600/35 dark:border-[#A3E635]/45',
  WITHDRAWAL: 'bg-slate-500/10 text-[#18392E] dark:text-[#B8D4C8] border-[#18392E]/20 dark:border-white/15',
  REFUND: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/35',
};

const PULSING = new Set(['ACTIVE', 'SUBMITTED', 'INVITED', 'APPLIED', 'OPEN', 'DISPUTED']);

export default function StatusBadge({ status }) {
  const style = STYLES[status] || 'bg-[#18392E]/10 text-[#18392E] dark:text-[#F8FAFC] border-[#18392E]/20';
  const showDot = PULSING.has(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors ${style}`}
    >
      {showDot && (
        <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
      )}
      {(status || '').replaceAll('_', ' ')}
    </span>
  );
}
