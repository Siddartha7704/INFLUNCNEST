import { CheckCircle2, CircleDot, Lock, ShieldAlert } from 'lucide-react';

export default function EscrowPipelineStepper({ collaboration }) {
  const milestones = collaboration.milestones || [];
  const draft = milestones.find((m) => m.stage === 'DRAFT_SCRIPT');
  const final = milestones.find((m) => m.stage === 'FINAL_VIDEO');
  const hasOpenDispute = (collaboration.disputes || []).some((d) => d.status === 'OPEN');

  const isLocked = collaboration.status === 'ACTIVE' || collaboration.status === 'COMPLETED';
  const isDraftDone = draft?.status === 'APPROVED';
  const isFinalDone = final?.status === 'APPROVED' || collaboration.status === 'COMPLETED';

  const steps = [
    {
      label: '100% Locked',
      sub: collaboration.status === 'INVITED' ? 'Awaiting Accept' : 'Escrow Active',
      done: isLocked,
      active: collaboration.status === 'INVITED',
    },
    {
      label: '30% Script',
      sub: draft ? draft.status.replaceAll('_', ' ') : 'Pending',
      done: isDraftDone,
      active: isLocked && !isDraftDone,
    },
    {
      label: '70% Video',
      sub: final ? final.status.replaceAll('_', ' ') : 'Pending',
      done: isFinalDone,
      active: isDraftDone && !isFinalDone,
    },
    {
      label: hasOpenDispute ? 'Disputed' : 'Settled',
      sub: hasOpenDispute ? 'Admin Review' : isFinalDone ? '10% Fee Settled' : 'Final Payout',
      done: isFinalDone && !hasOpenDispute,
      alert: hasOpenDispute,
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#18392E]/15 dark:border-[#A3E635]/20">
      {steps.map((step, idx) => (
        <div
          key={step.label}
          className={`p-2.5 rounded-xl border transition-all duration-300 ${
            step.alert
              ? 'bg-rose-500/12 border-rose-500/40 text-rose-700 dark:text-rose-300'
              : step.done
              ? 'bg-[#64952B]/15 dark:bg-[#A3E635]/18 border-[#64952B]/40 dark:border-[#A3E635]/45 text-[#18392E] dark:text-[#D6FF78]'
              : step.active
              ? 'bg-[#C8FA4E]/25 dark:bg-[#A3E635]/10 border-[#64952B]/40 dark:border-[#C8FA4E]/45 text-[#18392E] dark:text-[#F4FFB0] shadow-[0_0_12px_rgba(163,230,53,0.18)]'
              : 'bg-[#B4E4AE]/25 dark:bg-[#061F20]/50 border-[#18392E]/12 dark:border-white/10 text-[#3A5D4D] dark:text-[#B8D4C8]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-extrabold">{idx + 1}. {step.label}</span>
            {step.alert ? (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 animate-pulse" />
            ) : step.done ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#64952B] dark:text-[#A3E635]" />
            ) : step.active ? (
              <CircleDot className="w-3.5 h-3.5 shrink-0 animate-pulse text-[#64952B] dark:text-[#D6FF78]" />
            ) : (
              <Lock className="w-3 h-3 opacity-60 shrink-0" />
            )}
          </div>
          <p className="text-[10px] opacity-85 mt-0.5 truncate font-semibold">{step.sub}</p>
        </div>
      ))}
    </div>
  );
}
