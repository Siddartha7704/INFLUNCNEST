import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut, Shield, UserCheck, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../api/axios';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const dashboardPath =
    user?.role === 'BRAND' ? '/brand' : user?.role === 'CREATOR' ? '/creator' : '/admin';

  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-[#18392E]/15 dark:border-[#A3E635]/20 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center">
          <Logo />
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <ThemeToggle />

          {user ? (
            <>
              {user.wallet && user.role !== 'ADMIN' && (
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-[#18392E]/70 backdrop-blur-md border border-[#18392E]/15 dark:border-[#A3E635]/25 text-xs">
                  <Wallet className="w-3.5 h-3.5 text-[#64952B] dark:text-[#A3E635]" />
                  <span className="font-bold tabular-nums">{formatINR(user.wallet.available_balance)}</span>
                </div>
              )}

              <Link
                to={dashboardPath}
                className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold"
              >
                {user.role === 'ADMIN' ? <Shield className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                <span>Open {user.role}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                onClick={handleLogout}
                className="btn-magic p-2 rounded-xl text-rose-600 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="btn-magic btn-magic-secondary px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold"
              >
                Log In
              </Link>
              <Link
                to="/auth?mode=register"
                className="btn-magic btn-magic-primary px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
