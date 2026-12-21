import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, CheckCircle2, Lock, Mail, ShieldCheck, User, UserCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import AnimatedBackground from '../components/AnimatedBackground';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/axios';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState('BRAND');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: '',
    password: '',
    full_name: '',
    company_name: '',
    industry: '',
    website: '',
    gst_number: '',
    display_name: '',
    niche: 'TECH',
    platform: 'YOUTUBE',
    channel_url: '',
    followers_count: '50000',
    engagement_rate: '5.50',
    base_price: '25000',
  });

  const redirectByRole = (userRole) => {
    if (userRole === 'BRAND') navigate('/brand');
    else if (userRole === 'CREATOR') navigate('/creator');
    else navigate('/admin');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const u = await login(form.email, form.password);
        showToast('success', `Welcome back, ${u.full_name}!`);
        redirectByRole(u.role);
      } else {
        const payload = {
          email: form.email,
          password: form.password,
          full_name: form.full_name,
          role,
        };
        if (role === 'BRAND') {
          payload.company_name = form.company_name;
          payload.industry = form.industry;
          if (form.website) payload.website = form.website;
          payload.gst_number = form.gst_number;
        } else {
          payload.display_name = form.display_name || form.full_name;
          payload.niche = form.niche;
          payload.platform = form.platform;
          if (form.channel_url) payload.channel_url = form.channel_url;
          payload.followers_count = Number(form.followers_count || 0);
          payload.engagement_rate = form.engagement_rate || '4.50';
          payload.base_price = form.base_price || '25000';
        }
        const u = await register(payload);
        showToast('success', `Account created! Welcome to INFLUN‘C’NEST.`);
        redirectByRole(u.role);
      }
    } catch (err) {
      const msg = extractErrorMessage(err, 'Authentication failed.');
      setError(msg);
      showToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/80 dark:bg-[#061F20]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#64952B] dark:focus:ring-[#A3E635]';

  return (
    <div className="min-h-screen flex flex-col relative">
      <AnimatedBackground />
      <Navbar />

      <div className="flex-1 max-w-5xl w-full mx-auto px-4 py-10 grid lg:grid-cols-12 gap-8 items-start animate-fade-up">
        <div className="lg:col-span-7 glass-card p-6 sm:p-8">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-[#B4E4AE]/45 dark:bg-[#061F20]/60 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`btn-magic flex-1 py-2.5 rounded-lg text-sm font-bold ${
                mode === 'login' ? 'btn-magic-primary' : 'text-[#18392E] dark:text-[#F8FAFC]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`btn-magic flex-1 py-2.5 rounded-lg text-sm font-bold ${
                mode === 'register' ? 'btn-magic-primary' : 'text-[#18392E] dark:text-[#F8FAFC]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#3A5D4D] dark:text-[#B8D4C8] mb-2">
                    Select Account Role
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRole('BRAND')}
                      className={`btn-magic p-3.5 rounded-xl border-2 text-left flex items-center gap-3 ${
                        role === 'BRAND'
                          ? 'border-[#64952B] dark:border-[#A3E635] bg-[#64952B]/10 dark:bg-[#A3E635]/15'
                          : 'border-[#18392E]/15 dark:border-white/10'
                      }`}
                    >
                      <Building2 className="w-5 h-5 text-[#64952B] dark:text-[#A3E635]" />
                      <div>
                        <p className="text-sm font-bold">Brand</p>
                        <p className="text-[11px] text-[#3A5D4D] dark:text-[#B8D4C8]">Sponsor &amp; Fund Escrow</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('CREATOR')}
                      className={`btn-magic p-3.5 rounded-xl border-2 text-left flex items-center gap-3 ${
                        role === 'CREATOR'
                          ? 'border-[#64952B] dark:border-[#A3E635] bg-[#64952B]/10 dark:bg-[#A3E635]/15'
                          : 'border-[#18392E]/15 dark:border-white/10'
                      }`}
                    >
                      <UserCheck className="w-5 h-5 text-[#64952B] dark:text-[#A3E635]" />
                      <div>
                        <p className="text-sm font-bold">Creator</p>
                        <p className="text-[11px] text-[#3A5D4D] dark:text-[#B8D4C8]">Pitch &amp; Earn Safely</p>
                      </div>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 opacity-50 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={form.full_name}
                      onChange={update('full_name')}
                      placeholder="Your full name"
                      className={`${inputCls} pl-10`}
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 opacity-50 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={update('email')}
                  placeholder="you@company.com"
                  className={`${inputCls} pl-10`}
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
                  minLength={6}
                  value={form.password}
                  onChange={update('password')}
                  placeholder="••••••••"
                  className={`${inputCls} pl-10`}
                />
              </div>
            </div>

            {mode === 'register' && role === 'BRAND' && (
              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#18392E]/15 dark:border-[#A3E635]/20">
                <div>
                  <label className="block text-xs font-semibold mb-1">Company Name *</label>
                  <input type="text" required value={form.company_name} onChange={update('company_name')} placeholder="Acme Corp" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Industry</label>
                  <input type="text" value={form.industry} onChange={update('industry')} placeholder="Consumer Tech" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Website URL</label>
                  <input type="url" value={form.website} onChange={update('website')} placeholder="https://yourbrand.com" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">GSTIN</label>
                  <input type="text" value={form.gst_number} onChange={update('gst_number')} placeholder="27AABCT1234F1Z5" className={inputCls} />
                </div>
              </div>
            )}

            {mode === 'register' && role === 'CREATOR' && (
              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#18392E]/15 dark:border-[#A3E635]/20">
                <div>
                  <label className="block text-xs font-semibold mb-1">Display Name *</label>
                  <input type="text" required value={form.display_name} onChange={update('display_name')} placeholder="Your Channel Handle" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Niche</label>
                  <select value={form.niche} onChange={update('niche')} className={inputCls}>
                    <option value="TECH">Tech</option>
                    <option value="FOOD">Food</option>
                    <option value="FITNESS">Fitness</option>
                    <option value="FINANCE">Finance</option>
                    <option value="LIFESTYLE">Lifestyle</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Platform</label>
                  <select value={form.platform} onChange={update('platform')} className={inputCls}>
                    <option value="YOUTUBE">YouTube</option>
                    <option value="INSTAGRAM">Instagram</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Channel URL</label>
                  <input type="url" value={form.channel_url} onChange={update('channel_url')} placeholder="https://youtube.com/@handle" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Followers Count</label>
                  <input type="number" min="0" value={form.followers_count} onChange={update('followers_count')} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Base Price (INR)</label>
                  <input type="number" min="500" value={form.base_price} onChange={update('base_price')} className={inputCls} />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm disabled:opacity-60"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In to Workspace' : `Register as ${role}`}
            </button>
          </form>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="glass-card-hover p-6 bg-[#18392E]/90 dark:bg-[#18392E]/75 text-[#F8FAFC] border-[#A3E635]/35 space-y-4">
            <div className="flex items-center gap-2 text-[#D6FF78] text-xs font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-[#A3E635]" />
              30% / 70% Escrow Shield
            </div>
            <h3 className="text-lg font-extrabold">Two-Way Brand &amp; Creator Deals</h3>
            <div className="space-y-2.5 text-xs text-[#B8D4C8]">
              <p className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Brands launch campaigns, invite matched creators, or approve incoming creator promotion requests.</span>
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>Creators browse active Brand campaigns and pitch their proposed sponsorship rate directly.</span>
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>100% of agreed funds lock into atomic escrow and settle 30% on Draft Script + 70% on Final Video.</span>
              </p>
            </div>
            <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs">
              <span className="text-[#B8D4C8]">Platform Administrator?</span>
              <Link to="/admin/login" className="text-[#D6FF78] font-bold hover:underline">
                Admin Security Login →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
