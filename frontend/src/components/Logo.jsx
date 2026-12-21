import { ShieldCheck } from 'lucide-react';

export default function Logo({ forceLight = false, size = 'md' }) {
  const textSize = size === 'lg' ? 'text-2xl' : 'text-lg sm:text-xl';
  const iconBox = size === 'lg' ? 'h-11 w-11 rounded-2xl' : 'h-9 w-9 rounded-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none group">
      <div
        className={`${iconBox} bg-gradient-to-br from-[#061F20] to-[#18392E] border border-[#A3E635]/45 flex items-center justify-center shadow-md relative group-hover:scale-105 transition-transform duration-300`}
      >
        <ShieldCheck className="w-5 h-5 text-[#A3E635]" />
        <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full bg-[#D6FF78] border-2 border-[#061F20] animate-pulse shadow-[0_0_8px_#A3E635]" />
      </div>
      <div className="leading-none">
        <span
          className={`font-display font-extrabold tracking-tight ${textSize} ${
            forceLight ? 'text-[#F8FAFC]' : 'text-[#18392E] dark:text-[#F8FAFC]'
          }`}
        >
          INFLUN
          <span className="text-[#64952B] dark:text-[#A3E635] mx-0.5 font-black">‘C’</span>
          NEST
        </span>
        <span
          className={`block text-[10px] font-bold tracking-widest uppercase mt-0.5 ${
            forceLight ? 'text-[#B8D4C8]' : 'text-[#3A5D4D] dark:text-[#B8D4C8]'
          }`}
        >
          30/70 Escrow Shield
        </span>
      </div>
    </div>
  );
}
