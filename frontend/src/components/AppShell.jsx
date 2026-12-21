import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Shield, UserCheck, Wallet, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../api/axios';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import AnimatedBackground from './AnimatedBackground';

export default function AppShell({
  portalLabel,
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  headerActions,
  children,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full p-4 justify-between">
      <div className="space-y-6">
        <div className="px-1 pt-1 flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#3A5D4D] dark:text-[#B8D4C8] hover:bg-[#64952B]/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Identity Pill */}
        <div className="p-3.5 rounded-2xl bg-[#18392E] dark:bg-[#18392E]/85 text-[#F8FAFC] border border-[#A3E635]/30 shadow-[0_10px_28px_-10px_rgba(163,230,53,0.28)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D6FF78]">
              {portalLabel}
            </span>
            <span className="h-2 w-2 rounded-full bg-[#A3E635] animate-pulse shadow-[0_0_8px_#A3E635]" />
          </div>
          <p className="text-sm font-bold truncate mt-1">
            {user?.brand_profile?.company_name || user?.creator_profile?.display_name || user?.full_name}
          </p>
          <p className="text-[11px] text-[#B8D4C8] truncate">{user?.email}</p>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setMobileOpen(false);
                }}
                className={`btn-magic w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${
                  isActive
                    ? 'bg-[#64952B] dark:bg-[#A3E635] text-white dark:text-[#061F20] shadow-[0_0_18px_var(--mf-accent-glow)]'
                    : 'text-[#18392E] dark:text-[#F8FAFC]/85 hover:bg-[#B4E4AE]/55 dark:hover:bg-[#18392E]/80 hover:text-[#18392E] dark:hover:text-[#D6FF78]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-all ${
                      isActive
                        ? 'bg-white dark:bg-[#061F20] shadow-[0_0_8px_currentColor]'
                        : 'bg-transparent'
                    }`}
                  />
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge !== null && Number(item.badge) > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isActive
                        ? 'bg-white/25 dark:bg-[#061F20]/20 text-current'
                        : 'bg-[#64952B]/15 dark:bg-[#A3E635]/20 text-[#64952B] dark:text-[#D6FF78]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Wallet + Controls */}
      <div className="space-y-3 pt-4 border-t border-[#18392E]/15 dark:border-[#A3E635]/20">
        {user?.wallet && user?.role !== 'ADMIN' && (
          <div className="p-3 rounded-xl bg-[#B4E4AE]/40 dark:bg-[#18392E]/70 border border-[#64952B]/30 dark:border-[#A3E635]/30 space-y-1 backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#18392E] dark:text-[#D6FF78]">
              <span className="flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5 text-[#64952B] dark:text-[#A3E635]" /> Available
              </span>
              <span className="tabular-nums">{formatINR(user.wallet.available_balance)}</span>
            </div>
            {user.role === 'BRAND' && (
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
                <span>In Escrow</span>
                <span className="tabular-nums">{formatINR(user.wallet.escrow_locked_balance)}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={handleLogout}
            className="btn-magic flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex relative">
      <AnimatedBackground />

      {/* Desktop Fixed Glass Sidebar */}
      <aside className="hidden lg:block w-68 xl:w-72 shrink-0 border-r border-[#18392E]/15 dark:border-[#A3E635]/20 glass-panel sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#061F20]/65 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 h-full bg-[#ECF8D7]/95 dark:bg-[#061F20]/95 backdrop-blur-xl border-r border-[#18392E]/20 dark:border-[#A3E635]/25">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 glass-panel border-b border-[#18392E]/15 dark:border-[#A3E635]/20 px-4 sm:px-8 py-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/75 dark:bg-[#18392E]/75 backdrop-blur-md"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  {user?.role === 'ADMIN' ? (
                    <Shield className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
                  )}
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64952B] dark:text-[#A3E635]">
                    {portalLabel}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{title}</h1>
                {subtitle && <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">{subtitle}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {headerActions}
              <div className="lg:hidden">
                <ThemeToggle compact />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 animate-fade-up">
          {children}
        </main>
      </div>
    </div>
  );
}
