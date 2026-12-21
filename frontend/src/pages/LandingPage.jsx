import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  FileCheck2,
  Lock,
  Scale,
  ShieldCheck,
  Sliders,
  UserCheck,
  Wallet,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Logo from '../components/Logo';
import AnimatedBackground from '../components/AnimatedBackground';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../api/axios';

const ROLE_SHOWCASE = {
  BRAND: {
    title: 'Sponsor With Zero Delivery Risk',
    points: [
      'Algorithmic 0–100 Match Score across Tech, Food, Fitness, Finance & Lifestyle creators',
      'Review direct promotion proposals from creators or send targeted campaign invites',
      'Slide-over Milestone Review Drawer for 30% Script & 70% Video with Revision requests',
      'One-click ReportLab PDF settlement invoices with GST & 10% fee breakdown',
    ],
  },
  CREATOR: {
    title: 'Browse Campaigns & Pitch Brands Directly',
    points: [
      'Explore open Brand campaigns and send promotion requests with your proposed rate',
      'Verified escrow backing before you ever write a single script line',
      'Automatic 30% payout when Brand approves your Draft Script, plus 70% Final Video release',
      'Instant bank withdrawal ledger and neutral Admin dispute protection',
    ],
  },
  ADMIN: {
    title: 'Secure Governance & Escrow Arbitration',
    points: [
      'Protected Admin authentication gateway with strict role & credential verification',
      'Live Recharts analytics of Escrow Volume & 10% Platform Revenue by niche',
      'Creator KYC approval queue & atomic Dispute Arbitration (Brand Refund vs Creator Release)',
      'Complete immutable WalletTransaction audit trail across all accounts',
    ],
  },
};

export default function LandingPage() {
  const { user } = useAuth();
  const [simAmount, setSimAmount] = useState(50000);
  const [showcaseRole, setShowcaseRole] = useState('BRAND');

  const draftPayout = simAmount * 0.3;
  const finalGross = simAmount * 0.7;
  const platformFee = simAmount * 0.1;
  const finalNet = finalGross - platformFee;
  const totalCreatorNet = simAmount - platformFee;

  return (
    <div className="min-h-screen flex flex-col relative">
      <AnimatedBackground />
      <Navbar />

      {/* Hero Section with Interactive Live Escrow Simulator */}
      <section className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#B4E4AE]/55 dark:bg-[#18392E]/80 border border-[#64952B]/35 dark:border-[#A3E635]/35 text-xs font-bold text-[#18392E] dark:text-[#D6FF78] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#64952B] dark:bg-[#A3E635] animate-ping" />
              <span>Empowering Creators. Protecting Brands.</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06]">
              Magical{' '}
              <span className="bg-gradient-to-r from-[#64952B] via-[#A3E635] to-[#D6FF78] dark:from-[#D6FF78] dark:via-[#A3E635] dark:to-[#C8FA4E] bg-clip-text text-transparent">
                30% / 70% Escrow
              </span>{' '}
              for Modern Sponsorships.
            </h1>

            <p className="text-base sm:text-lg text-[#3A5D4D] dark:text-[#B8D4C8] max-w-2xl leading-relaxed">
              Every contract on <span className="font-extrabold text-[#18392E] dark:text-[#F8FAFC]">INFLUN‘C’NEST</span>{' '}
              connects Brands and Creators directly—supporting both Brand invitations and Creator campaign pitches—while
              locking 100% of agreed funds in atomic escrow across a{' '}
              <span className="text-[#64952B] dark:text-[#A3E635] font-bold">30% Script</span> /{' '}
              <span className="text-[#64952B] dark:text-[#D6FF78] font-bold">70% Video</span> release pipeline.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              {user ? (
                <Link
                  to={user.role === 'BRAND' ? '/brand' : user.role === 'CREATOR' ? '/creator' : '/admin'}
                  className="btn-magic btn-magic-primary inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm"
                >
                  Open My {user.role} Workspace
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/auth?mode=register"
                    className="btn-magic btn-magic-primary inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm"
                  >
                    Create Brand or Creator Account
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/auth"
                    className="btn-magic btn-magic-secondary inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#18392E]/15 dark:border-[#A3E635]/20 max-w-xl">
              <div>
                <p className="text-2xl font-extrabold tabular-nums">100%</p>
                <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">Upfront Escrow Lock</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-[#64952B] dark:text-[#A3E635] tabular-nums">30 / 70</p>
                <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">Milestone Split</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-[#64952B] dark:text-[#D6FF78] tabular-nums">10%</p>
                <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">Flat Escrow Fee</p>
              </div>
            </div>
          </div>

          {/* Interactive Live 30% / 70% Escrow Calculator */}
          <div className="lg:col-span-5">
            <div className="glass-card-hover p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
                  <span className="font-extrabold text-xs tracking-wider uppercase">
                    Live Escrow Split Simulator
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#64952B]/15 dark:bg-[#A3E635]/20 text-[#64952B] dark:text-[#D6FF78] text-[11px] font-bold">
                  Interactive
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] font-semibold">Agreed Deal Value</span>
                  <span className="text-xl font-extrabold text-[#64952B] dark:text-[#A3E635] tabular-nums">
                    {formatINR(simAmount)}
                  </span>
                </div>
                <input
                  type="range"
                  min={10000}
                  max={500000}
                  step={5000}
                  value={simAmount}
                  onChange={(e) => setSimAmount(Number(e.target.value))}
                  className="w-full accent-[#64952B] dark:accent-[#A3E635] cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[25000, 50000, 100000, 250000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSimAmount(preset)}
                      className={`btn-magic px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        simAmount === preset
                          ? 'bg-[#64952B] dark:bg-[#A3E635] text-white dark:text-[#061F20] border-transparent'
                          : 'border-[#18392E]/20 dark:border-[#A3E635]/25 text-[#18392E] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {formatINR(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#B4E4AE]/40 dark:bg-[#061F20]/55 border border-[#18392E]/15 dark:border-[#A3E635]/20 flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold">
                    <Lock className="w-3.5 h-3.5 text-[#64952B] dark:text-[#A3E635]" />
                    Step 1: Locked in Escrow (100%)
                  </span>
                  <span className="font-extrabold tabular-nums">{formatINR(simAmount)}</span>
                </div>

                <div className="p-3 rounded-xl bg-[#64952B]/12 dark:bg-[#A3E635]/15 border border-[#64952B]/30 dark:border-[#A3E635]/30 flex items-center justify-between">
                  <span className="font-semibold">Step 2: Draft Script Release (30%)</span>
                  <span className="font-extrabold text-[#64952B] dark:text-[#D6FF78] tabular-nums">
                    + {formatINR(draftPayout)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#64952B]/12 dark:bg-[#A3E635]/15 border border-[#64952B]/30 dark:border-[#A3E635]/30 flex items-center justify-between">
                  <div>
                    <span className="font-semibold block">
                      Step 3: Final Video Net Release (70% - 10% fee)
                    </span>
                    <span className="text-[11px] text-[#3A5D4D] dark:text-[#B8D4C8]">
                      Gross {formatINR(finalGross)} − Fee {formatINR(platformFee)}
                    </span>
                  </div>
                  <span className="font-extrabold text-[#64952B] dark:text-[#D6FF78] tabular-nums">
                    + {formatINR(finalNet)}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#18392E]/15 dark:border-[#A3E635]/20 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">Total Creator Net Payout (90%)</span>
                <span className="text-base font-extrabold text-[#64952B] dark:text-[#A3E635] tabular-nums">
                  {formatINR(totalCreatorNet)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Way Sponsorship Onboarding Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="glass-card-hover p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="h-11 w-11 rounded-2xl bg-[#18392E] text-[#A3E635] flex items-center justify-center border border-[#A3E635]/30">
                <Building2 className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-extrabold">For Brands &amp; Sponsors</h2>
              <p className="text-xs sm:text-sm text-[#3A5D4D] dark:text-[#B8D4C8] leading-relaxed">
                Launch sponsorship campaigns, inspect incoming creator promotion pitches, invite top matched creators,
                and release funds only as milestones pass review.
              </p>
            </div>
            <Link
              to="/auth?mode=register"
              className="btn-magic btn-magic-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold w-fit"
            >
              Register as Brand
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="glass-card-hover p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="h-11 w-11 rounded-2xl bg-[#18392E] text-[#D6FF78] flex items-center justify-center border border-[#A3E635]/30">
                <UserCheck className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-extrabold">For Content Creators</h2>
              <p className="text-xs sm:text-sm text-[#3A5D4D] dark:text-[#B8D4C8] leading-relaxed">
                Browse active Brand campaigns, send tailored promotion proposals with your rate and pitch, and receive
                guaranteed 30% / 70% escrow payouts upon milestone approval.
              </p>
            </div>
            <Link
              to="/auth?mode=register"
              className="btn-magic btn-magic-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold w-fit"
            >
              Register as Creator
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive Role Workflow Explorer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="glass-card p-6 sm:p-8 grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#64952B] dark:text-[#A3E635]">
              Platform Capabilities
            </p>
            <h2 className="text-2xl font-extrabold">Built Around Every Participant</h2>
            <div className="flex flex-wrap gap-2 pt-2">
              {['BRAND', 'CREATOR', 'ADMIN'].map((r) => (
                <button
                  key={r}
                  onClick={() => setShowcaseRole(r)}
                  className={`btn-magic px-4 py-2 rounded-xl text-xs font-extrabold ${
                    showcaseRole === r ? 'btn-magic-primary' : 'btn-magic-secondary'
                  }`}
                >
                  {r} Portal
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 p-5 rounded-2xl bg-[#B4E4AE]/35 dark:bg-[#061F20]/60 border border-[#18392E]/15 dark:border-[#A3E635]/20 space-y-3">
            <h3 className="text-base font-extrabold text-[#64952B] dark:text-[#D6FF78]">
              {ROLE_SHOWCASE[showcaseRole].title}
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {ROLE_SHOWCASE[showcaseRole].points.map((pt) => (
                <div key={pt} className="flex items-start gap-2 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-[#64952B] dark:text-[#A3E635] shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 w-full">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: BadgeCheck,
              title: 'Match Score Engine',
              desc: '0–100 creator ranking by engagement rate, KYC verification, and budget alignment.',
            },
            {
              icon: Wallet,
              title: 'Row-Locked Escrow',
              desc: 'Every deposit, lock, milestone release, and withdrawal runs inside atomic MySQL locks.',
            },
            {
              icon: FileCheck2,
              title: 'ReportLab PDF Invoices',
              desc: 'Download itemized GST & 10% fee settlement statements on any collaboration.',
            },
            {
              icon: Scale,
              title: 'Neutral Arbitration',
              desc: 'Protected Admin governance resolves disputes cleanly with full ledger transparency.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="glass-card-hover p-5">
                <Icon className="w-6 h-6 text-[#64952B] dark:text-[#A3E635] mb-3" />
                <h3 className="font-bold text-sm">{item.title}</h3>
                <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="mt-auto bg-[#18392E] dark:bg-[#041415] text-[#B8D4C8] py-8 border-t border-[#A3E635]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo forceLight />
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span>INFLUN‘C’NEST — Empowering Creators. Protecting Brands.</span>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#A3E635]/30 text-[#D6FF78] hover:bg-[#A3E635]/15 transition font-semibold"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Console
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
