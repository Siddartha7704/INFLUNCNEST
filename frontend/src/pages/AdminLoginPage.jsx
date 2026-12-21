import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/axios';

export default function AdminLoginPage() {
  const { adminLogin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminLogin(email, password);
      showToast('success', 'Administrator credentials verified.');
      navigate('/admin');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Invalid Administrator credentials.');
      setError(msg);
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/80 dark:bg-[#061F20]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#64952B] dark:focus:ring-[#A3E635]';

  return (
    <div className="min-h-screen flex flex-col relative">
      <AnimatedBackground />

      <header className="sticky top-0 z-40 glass-panel border-b border-[#18392E]/15 dark:border-[#A3E635]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/"
              className="btn-magic btn-magic-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Site
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md glass-card-hover p-7 sm:p-8 space-y-6 animate-fade-up">
          <div className="flex items-center justify-between">
            <div className="h-12 w-12 rounded-2xl bg-[#18392E] border border-[#A3E635]/40 flex items-center justify-center text-[#A3E635] shadow-md">
              <KeyRound className="w-6 h-6" />
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-[11px] font-extrabold">
              <ShieldAlert className="w-3.5 h-3.5" />
              Restricted Access
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Administrator Sign In</h1>
            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1 leading-relaxed">
              Enter your authorized INFLUN‘C’NEST Administrator credentials to access KYC approvals, dispute arbitration, and escrow audit logs.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Administrator Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 opacity-50 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@influncnest.com"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 opacity-50 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting ? 'Verifying Credentials...' : 'Unlock Admin Console'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
