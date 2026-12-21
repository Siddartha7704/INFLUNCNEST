import { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Lock,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AppShell from '../components/AppShell';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import EscrowPipelineStepper from '../components/EscrowPipelineStepper';
import api, { extractErrorMessage, formatINR } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';

export default function BrandDashboard() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { theme } = useTheme();
  const [tab, setTab] = useState('collaborations');
  const [campaigns, setCampaigns] = useState([]);
  const [collaborations, setCollaborations] = useState([]);
  const [creators, setCreators] = useState([]);
  const [wallet, setWallet] = useState({ available_balance: '0.00', escrow_locked_balance: '0.00', transactions: [] });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({ niche: 'ALL', platform: 'ALL', max_price: '', search: '' });

  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [campaignForm, setCampaignForm] = useState({
    title: '',
    description: '',
    niche: 'TECH',
    total_budget: '75000',
    deadline: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
  });

  const [inviteTarget, setInviteTarget] = useState(null);
  const [inviteForm, setInviteForm] = useState({ campaign_id: '', agreed_amount: '' });

  const [reviewCollab, setReviewCollab] = useState(null);
  const [feedbackMap, setFeedbackMap] = useState({});

  const [disputeCollab, setDisputeCollab] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');

  const [depositAmount, setDepositAmount] = useState('50000');
  const [busy, setBusy] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [campRes, collabRes, walletRes] = await Promise.all([
        api.get('/campaigns/'),
        api.get('/collaborations/'),
        api.get('/wallet/'),
      ]);
      setCampaigns(campRes.data);
      setCollaborations(collabRes.data);
      setWallet(walletRes.data);
      if (reviewCollab) {
        const updated = collabRes.data.find((c) => c.id === reviewCollab.id);
        if (updated) setReviewCollab(updated);
      }
    } catch (err) {
      showToast('error', extractErrorMessage(err, 'Failed to load Brand workspace.'));
    } finally {
      setLoading(false);
    }
  }, [reviewCollab?.id, showToast]);

  const fetchCreators = useCallback(async () => {
    try {
      const params = {};
      if (filters.niche !== 'ALL') params.niche = filters.niche;
      if (filters.platform !== 'ALL') params.platform = filters.platform;
      if (filters.max_price) params.max_price = filters.max_price;
      if (filters.search) params.search = filters.search;
      const { data } = await api.get('/creators/', { params });
      setCreators(data);
    } catch (err) {
      showToast('error', extractErrorMessage(err, 'Failed to load creator discovery.'));
    }
  }, [filters, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    fetchCreators();
  }, [fetchCreators]);

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/campaigns/', campaignForm);
      setShowCampaignModal(false);
      setCampaignForm({
        title: '',
        description: '',
        niche: 'TECH',
        total_budget: '75000',
        deadline: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
      });
      await fetchAll();
      showToast('success', 'Campaign launched! Invite creators from Discovery.');
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const openInviteModal = (creator) => {
    const eligible = campaigns.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS');
    setInviteTarget(creator);
    setInviteForm({
      campaign_id: eligible[0]?.id ? String(eligible[0].id) : '',
      agreed_amount: String(creator.base_price || '30000'),
    });
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    if (!inviteForm.campaign_id) {
      showToast('error', 'Create or select an active campaign first.');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/campaigns/${inviteForm.campaign_id}/invite/`, {
        creator_id: inviteTarget.id,
        agreed_amount: inviteForm.agreed_amount,
      });
      const name = inviteTarget.display_name;
      setInviteTarget(null);
      await fetchAll();
      showToast('success', `Escrow invitation sent to ${name}!`);
      setTab('collaborations');
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMilestoneReview = async (milestoneId, action) => {
    setBusy(true);
    try {
      const notes = feedbackMap[milestoneId] || '';
      const { data } = await api.post(`/milestones/${milestoneId}/review/`, {
        action,
        feedback_notes: notes,
      });
      setReviewCollab(data);
      await Promise.all([fetchAll(), refreshUser()]);
      showToast(
        'success',
        action === 'approve'
          ? 'Milestone approved! Escrow funds released atomically.'
          : 'Revision requested with feedback notes.'
      );
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeposit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/wallet/deposit/', { amount: depositAmount });
      await Promise.all([fetchAll(), refreshUser()]);
      showToast('success', `Deposited ${formatINR(depositAmount)} into your escrow wallet.`);
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRaiseDispute = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/collaborations/${disputeCollab.id}/dispute/`, { reason: disputeReason });
      setDisputeCollab(null);
      setDisputeReason('');
      await fetchAll();
      showToast('info', 'Dispute escalated to Admin Arbitration Desk.');
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadInvoice = async (collabId) => {
    try {
      const response = await api.get(`/collaborations/${collabId}/invoice/`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `influncnest_invoice_${collabId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('success', `Downloaded PDF Invoice #${collabId}`);
    } catch (err) {
      showToast('error', extractErrorMessage(err, 'Unable to download PDF invoice.'));
    }
  };

  const handleRespondApplication = async (collabId, action) => {
    setBusy(true);
    try {
      await api.post(`/collaborations/${collabId}/respond/`, { action });
      await Promise.all([fetchAll(), refreshUser()]);
      showToast(
        'success',
        action === 'accept'
          ? 'Creator promotion proposal accepted! 100% escrow locked & milestones created.'
          : 'Creator proposal declined.'
      );
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const activeCampaignsCount = campaigns.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS').length;
  const incomingApplications = collaborations.filter((c) => c.status === 'APPLIED');
  const pendingReviewCount = collaborations.filter((c) =>
    (c.milestones || []).some((m) => m.status === 'SUBMITTED')
  ).length;
  const totalSpend = collaborations.reduce((acc, col) => {
    const approvedSum = (col.milestones || [])
      .filter((m) => m.status === 'APPROVED')
      .reduce((s, m) => s + Number(m.amount || 0), 0);
    return acc + approvedSum;
  }, 0);

  const chartData = collaborations.map((c) => ({
    name: c.creator_name,
    agreed: Number(c.agreed_amount || 0),
    released: (c.milestones || [])
      .filter((m) => m.status === 'APPROVED')
      .reduce((s, m) => s + Number(m.amount || 0), 0),
  }));

  const navItems = [
    {
      id: 'collaborations',
      label: 'Escrow & Reviews',
      icon: Layers,
      badge: pendingReviewCount + incomingApplications.length,
    },
    { id: 'discover', label: 'Discover Creators', icon: Compass, badge: creators.length },
    { id: 'campaigns', label: 'My Campaigns', icon: Briefcase, badge: campaigns.length },
    { id: 'wallet', label: 'Escrow Wallet', icon: Wallet },
  ];

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/80 dark:bg-[#061F20]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#64952B] dark:focus:ring-[#A3E635]';

  return (
    <AppShell
      portalLabel="Brand Sponsor Portal"
      title={user?.brand_profile?.company_name || user?.full_name}
      subtitle={`${user?.brand_profile?.industry || 'Brand Partner'} • GSTIN: ${
        user?.brand_profile?.gst_number || 'Pending'
      }`}
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      headerActions={
        <>
          <button
            onClick={() => setTab('discover')}
            className="btn-magic btn-magic-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold"
          >
            <Compass className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
            Find Creators
          </button>
          <button
            onClick={() => setShowCampaignModal(true)}
            className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold"
          >
            <Plus className="w-4 h-4" />
            New Campaign
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card-hover p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Active Campaigns</span>
              <Briefcase className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">{activeCampaignsCount}</p>
            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1">{campaigns.length} total launched</p>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-[#64952B] dark:border-l-[#D6FF78]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Escrow Locked</span>
              <Lock className="w-4 h-4 text-[#64952B] dark:text-[#D6FF78]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">
              {formatINR(wallet.escrow_locked_balance)}
            </p>
            <p className="text-xs text-[#64952B] dark:text-[#A3E635] mt-1 font-semibold">
              {pendingReviewCount} submission(s) ready to review
            </p>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-[#64952B] dark:border-l-[#A3E635]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Total Milestone Spend</span>
              <CheckCircle2 className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">{formatINR(totalSpend)}</p>
            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1">Released to creators</p>
          </div>

          <div className="glass-card-hover p-5 bg-[#18392E] dark:bg-[#18392E]/85 text-[#F8FAFC] border-[#A3E635]/40">
            <div className="flex items-center justify-between text-xs font-semibold text-[#B8D4C8]">
              <span>Available Wallet</span>
              <Wallet className="w-4 h-4 text-[#A3E635]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums text-[#F8FAFC]">
              {formatINR(wallet.available_balance)}
            </p>
            <button
              onClick={() => setTab('wallet')}
              className="text-xs font-bold text-[#D6FF78] hover:underline mt-1"
            >
              + Instant Top-Up →
            </button>
          </div>
        </div>

        {loading ? (
          <div className="glass-card p-12 text-center text-sm opacity-70">Loading workspace...</div>
        ) : (
          <>
            {tab === 'collaborations' && (
              <div className="space-y-5">
                {incomingApplications.length > 0 && (
                  <div className="glass-card p-5 space-y-3 border-[#64952B]/40 dark:border-[#A3E635]/40">
                    <h2 className="text-sm font-extrabold flex items-center gap-2 text-[#64952B] dark:text-[#D6FF78]">
                      <Sparkles className="w-4 h-4" />
                      Incoming Creator Promotion Requests ({incomingApplications.length})
                    </h2>
                    <div className="grid md:grid-cols-2 gap-4">
                      {incomingApplications.map((app) => (
                        <div key={app.id} className="glass-card-hover p-4 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-[#64952B] dark:text-[#A3E635]">
                                {app.creator_name} ({app.creator_platform})
                              </span>
                              <StatusBadge status={app.status} />
                            </div>
                            <h3 className="font-extrabold text-sm">{app.campaign_title}</h3>
                            <p className="text-[11px] text-[#3A5D4D] dark:text-[#B8D4C8] tabular-nums">
                              {(app.creator_followers / 1000).toFixed(0)}K followers • {app.creator_engagement}% eng. • Proposed Escrow: <span className="font-extrabold text-[#18392E] dark:text-[#F8FAFC]">{formatINR(app.agreed_amount)}</span>
                            </p>
                            {app.pitch_message && (
                              <p className="text-xs bg-[#B4E4AE]/30 dark:bg-[#061F20]/55 p-2.5 rounded-xl border border-[#18392E]/15 dark:border-[#A3E635]/20 italic">
                                “{app.pitch_message}”
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleRespondApplication(app.id, 'accept')}
                              disabled={busy}
                              className="btn-magic btn-magic-primary flex-1 py-2 rounded-xl text-xs font-extrabold"
                            >
                              Accept &amp; Lock Escrow
                            </button>
                            <button
                              onClick={() => handleRespondApplication(app.id, 'reject')}
                              disabled={busy}
                              className="btn-magic btn-magic-secondary px-4 py-2 rounded-xl text-xs font-bold"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {chartData.length > 0 && (
                  <div className="glass-card p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="text-sm font-extrabold">Escrow Allocation vs Released Payouts</h3>
                        <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
                          Live breakdown across active &amp; completed creators
                        </p>
                      </div>
                    </div>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? 'rgba(163,230,53,0.12)' : 'rgba(24,57,46,0.12)'} />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#F8FAFC' : '#18392E' }} />
                          <YAxis tick={{ fontSize: 11, fill: theme === 'dark' ? '#B8D4C8' : '#3A5D4D' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: theme === 'dark' ? '#061F20' : '#FFFFFF',
                              borderColor: theme === 'dark' ? '#A3E635' : '#64952B',
                              borderRadius: '12px',
                              fontSize: '12px',
                              color: theme === 'dark' ? '#F8FAFC' : '#18392E',
                            }}
                            formatter={(val) => formatINR(val)}
                          />
                          <Bar
                            dataKey="agreed"
                            name="Total Agreed Escrow"
                            fill={theme === 'dark' ? '#D6FF78' : '#18392E'}
                            radius={[6, 6, 0, 0]}
                          />
                          <Bar
                            dataKey="released"
                            name="Released to Creator"
                            fill={theme === 'dark' ? '#A3E635' : '#64952B'}
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {collaborations.length === 0 ? (
                  <div className="glass-card p-10 text-center space-y-3">
                    <p className="text-sm font-semibold">No creator collaborations yet.</p>
                    <button
                      onClick={() => setTab('discover')}
                      className="btn-magic btn-magic-primary px-4 py-2 rounded-xl text-xs font-extrabold"
                    >
                      Discover &amp; Invite Creators
                    </button>
                  </div>
                ) : (
                  collaborations.map((col) => {
                    const hasSubmitted = (col.milestones || []).some((m) => m.status === 'SUBMITTED');
                    const openDispute = (col.disputes || []).find((d) => d.status === 'OPEN');
                    return (
                      <div key={col.id} className="glass-card-hover p-5 sm:p-6 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-extrabold">{col.campaign_title}</h3>
                              <StatusBadge status={col.status} />
                              {hasSubmitted && (
                                <span className="px-2.5 py-0.5 rounded-full bg-[#C8FA4E]/35 dark:bg-[#A3E635]/20 border border-[#64952B]/40 dark:border-[#A3E635]/45 text-[#18392E] dark:text-[#D6FF78] text-[11px] font-extrabold animate-pulse">
                                  Action Needed: Review Submission
                                </span>
                              )}
                              {openDispute && <StatusBadge status="DISPUTED" />}
                            </div>
                            <p className="text-sm text-[#3A5D4D] dark:text-[#B8D4C8]">
                              Creator: <span className="font-bold text-[#18392E] dark:text-[#F8FAFC]">{col.creator_name}</span> ({col.creator_platform} • {col.creator_niche})
                            </p>
                            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] tabular-nums">
                              Agreed Escrow: <span className="font-bold text-[#18392E] dark:text-[#F8FAFC]">{formatINR(col.agreed_amount)}</span> • Platform Fee (10%): {formatINR(col.platform_fee)} • Net Creator Payout: {formatINR(col.net_creator_payout)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {col.milestones?.length > 0 && (
                              <button
                                onClick={() => setReviewCollab(col)}
                                className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Review Milestones
                              </button>
                            )}
                            <button
                              onClick={() => handleDownloadInvoice(col.id)}
                              className="btn-magic btn-magic-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold"
                            >
                              <Download className="w-3.5 h-3.5 text-[#64952B] dark:text-[#A3E635]" />
                              PDF Invoice
                            </button>
                            {col.status === 'ACTIVE' && !openDispute && (
                              <button
                                onClick={() => setDisputeCollab(col)}
                                className="btn-magic inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Dispute
                              </button>
                            )}
                          </div>
                        </div>

                        <EscrowPipelineStepper collaboration={col} />
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'campaigns' && (
              <div className="grid md:grid-cols-2 gap-5">
                {campaigns.map((camp) => (
                  <div key={camp.id} className="glass-card-hover p-6 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-extrabold">{camp.title}</h3>
                        <StatusBadge status={camp.status} />
                      </div>
                      <p className="text-xs font-bold text-[#64952B] dark:text-[#A3E635] mt-1">
                        {camp.niche} • Deadline: {camp.deadline}
                      </p>
                      <p className="text-sm text-[#3A5D4D] dark:text-[#B8D4C8] mt-3 leading-relaxed">{camp.description}</p>
                    </div>
                    <div className="pt-4 border-t border-[#18392E]/15 dark:border-[#A3E635]/20 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">Campaign Budget</p>
                        <p className="text-base font-extrabold tabular-nums">{formatINR(camp.total_budget)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {camp.applications_count > 0 && (
                          <button
                            onClick={() => setTab('collaborations')}
                            className="btn-magic btn-magic-secondary px-3 py-2 rounded-xl text-xs font-bold text-[#64952B] dark:text-[#D6FF78]"
                          >
                            {camp.applications_count} Request(s)
                          </button>
                        )}
                        <button
                          onClick={() => setTab('discover')}
                          className="btn-magic btn-magic-primary px-4 py-2 rounded-xl text-xs font-extrabold"
                        >
                          Invite Creator
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'discover' && (
              <div className="space-y-5">
                <div className="glass-card p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 opacity-50 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={filters.search}
                      onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                      placeholder="Search creator or niche..."
                      className={`${inputCls} pl-9`}
                    />
                  </div>
                  <select
                    value={filters.niche}
                    onChange={(e) => setFilters((f) => ({ ...f, niche: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="ALL">All Niches</option>
                    <option value="TECH">Tech</option>
                    <option value="FOOD">Food</option>
                    <option value="FITNESS">Fitness</option>
                    <option value="FINANCE">Finance</option>
                    <option value="LIFESTYLE">Lifestyle</option>
                  </select>
                  <select
                    value={filters.platform}
                    onChange={(e) => setFilters((f) => ({ ...f, platform: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="ALL">All Platforms</option>
                    <option value="YOUTUBE">YouTube</option>
                    <option value="INSTAGRAM">Instagram</option>
                  </select>
                  <input
                    type="number"
                    value={filters.max_price}
                    onChange={(e) => setFilters((f) => ({ ...f, max_price: e.target.value }))}
                    placeholder="Max Price (INR)"
                    className={inputCls}
                  />
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {creators.map((c) => (
                    <div key={c.id} className="glass-card-hover p-5 flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-extrabold text-base">{c.display_name}</h3>
                            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
                              {c.platform} • {c.niche}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#18392E] text-[#D6FF78] border border-[#A3E635]/35 text-xs font-extrabold">
                            <Sparkles className="w-3 h-3" />
                            {c.match_score}%
                          </span>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-[#3A5D4D] dark:text-[#B8D4C8] mb-1">
                            <span>Match Compatibility</span>
                            <span className="text-[#64952B] dark:text-[#A3E635] font-bold">{c.match_score}/100</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-[#B4E4AE]/50 dark:bg-[#061F20]/70 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#64952B] via-[#A3E635] to-[#D6FF78] transition-all duration-500"
                              style={{ width: `${c.match_score}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#B4E4AE]/30 dark:bg-[#061F20]/50 border border-[#18392E]/12 dark:border-[#A3E635]/20 text-center">
                          <div>
                            <p className="text-xs font-extrabold tabular-nums">{(c.followers_count / 1000).toFixed(0)}K</p>
                            <p className="text-[10px] text-[#3A5D4D] dark:text-[#B8D4C8]">Followers</p>
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-[#64952B] dark:text-[#A3E635] tabular-nums">{c.engagement_rate}%</p>
                            <p className="text-[10px] text-[#3A5D4D] dark:text-[#B8D4C8]">Engagement</p>
                          </div>
                          <div>
                            <p className="text-xs font-extrabold tabular-nums">{formatINR(c.base_price)}</p>
                            <p className="text-[10px] text-[#3A5D4D] dark:text-[#B8D4C8]">Base Rate</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <StatusBadge status={c.kyc_status} />
                        <button
                          onClick={() => openInviteModal(c)}
                          className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Invite
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'wallet' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 glass-card p-6 space-y-4 h-fit">
                  <h3 className="text-lg font-extrabold">Top Up Escrow Wallet</h3>
                  <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
                    Add instant funds to back creator invitations with 100% atomic escrow.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[25000, 50000, 100000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDepositAmount(String(preset))}
                        className="btn-magic btn-magic-secondary px-3 py-1.5 rounded-lg text-xs font-bold"
                      >
                        + {formatINR(preset)}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleDeposit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Amount (INR)</label>
                      <input
                        type="number"
                        min="100"
                        step="100"
                        required
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(e.target.value)}
                        className={`${inputCls} font-extrabold`}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-magic btn-magic-primary w-full py-2.5 rounded-xl font-extrabold text-sm"
                    >
                      {busy ? 'Processing...' : 'Deposit Funds'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-8 glass-card overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#18392E]/15 dark:border-[#A3E635]/20 flex items-center justify-between">
                    <h3 className="font-extrabold">Wallet Audit Ledger</h3>
                    <span className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">{wallet.transactions.length} entries</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#B4E4AE]/35 dark:bg-[#061F20]/60 text-[#3A5D4D] dark:text-[#B8D4C8] uppercase">
                        <tr>
                          <th className="px-4 py-3">Type</th>
                          <th className="px-4 py-3">Description</th>
                          <th className="px-4 py-3 text-right">Amount</th>
                          <th className="px-4 py-3">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#18392E]/10 dark:divide-[#A3E635]/15">
                        {wallet.transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-[#B4E4AE]/20 dark:hover:bg-[#18392E]/60 transition">
                            <td className="px-4 py-3"><StatusBadge status={tx.tx_type} /></td>
                            <td className="px-4 py-3">{tx.description}</td>
                            <td className="px-4 py-3 text-right font-extrabold tabular-nums">{formatINR(tx.amount)}</td>
                            <td className="px-4 py-3 text-[#3A5D4D] dark:text-[#B8D4C8] whitespace-nowrap">
                              {new Date(tx.timestamp).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Campaign Modal */}
      <Modal
        open={showCampaignModal}
        onClose={() => setShowCampaignModal(false)}
        title="Launch New Sponsorship Campaign"
        subtitle="Set your niche, budget, and target deadline"
      >
        <form onSubmit={handleCreateCampaign} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Campaign Title</label>
            <input
              type="text"
              required
              value={campaignForm.title}
              onChange={(e) => setCampaignForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Flagship Earbuds Launch Review"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Niche</label>
              <select
                value={campaignForm.niche}
                onChange={(e) => setCampaignForm((f) => ({ ...f, niche: e.target.value }))}
                className={inputCls}
              >
                <option value="TECH">Tech</option>
                <option value="FOOD">Food</option>
                <option value="FITNESS">Fitness</option>
                <option value="FINANCE">Finance</option>
                <option value="LIFESTYLE">Lifestyle</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Total Budget (INR)</label>
              <input
                type="number"
                min="1000"
                required
                value={campaignForm.total_budget}
                onChange={(e) => setCampaignForm((f) => ({ ...f, total_budget: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Deadline</label>
            <input
              type="date"
              required
              value={campaignForm.deadline}
              onChange={(e) => setCampaignForm((f) => ({ ...f, deadline: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Campaign Brief &amp; Deliverables</label>
            <textarea
              rows={3}
              required
              value={campaignForm.description}
              onChange={(e) => setCampaignForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Outline key talking points, CTA requirements, and deliverable format..."
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm"
          >
            {busy ? 'Creating...' : 'Create Campaign'}
          </button>
        </form>
      </Modal>

      {/* Invite Creator Drawer */}
      <Modal
        variant="drawer"
        open={Boolean(inviteTarget)}
        onClose={() => setInviteTarget(null)}
        title={`Invite ${inviteTarget?.display_name || ''}`}
        subtitle="100% of agreed amount locks into escrow when the creator accepts"
      >
        <form onSubmit={handleSendInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Select Campaign</label>
            <select
              required
              value={inviteForm.campaign_id}
              onChange={(e) => setInviteForm((f) => ({ ...f, campaign_id: e.target.value }))}
              className={inputCls}
            >
              <option value="">-- Choose Campaign --</option>
              {campaigns
                .filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.niche})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Agreed Escrow Amount (INR)</label>
            <input
              type="number"
              min="1000"
              required
              value={inviteForm.agreed_amount}
              onChange={(e) => setInviteForm((f) => ({ ...f, agreed_amount: e.target.value }))}
              className={`${inputCls} font-extrabold`}
            />
          </div>

          <div className="p-4 rounded-xl bg-[#B4E4AE]/35 dark:bg-[#18392E]/70 border border-[#18392E]/15 dark:border-[#A3E635]/25 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#3A5D4D] dark:text-[#B8D4C8]">30% Draft Script Release</span>
              <span className="font-bold tabular-nums">{formatINR(Number(inviteForm.agreed_amount || 0) * 0.3)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#3A5D4D] dark:text-[#B8D4C8]">70% Final Video Gross</span>
              <span className="font-bold tabular-nums">{formatINR(Number(inviteForm.agreed_amount || 0) * 0.7)}</span>
            </div>
            <div className="flex justify-between text-[#64952B] dark:text-[#D6FF78] font-bold">
              <span>Platform Fee (10% deducted at Stage 2)</span>
              <span className="tabular-nums">{formatINR(Number(inviteForm.agreed_amount || 0) * 0.1)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm"
          >
            {busy ? 'Sending Invite...' : 'Send Escrow Invitation'}
          </button>
        </form>
      </Modal>

      {/* Slide-Over Milestone Review Drawer */}
      <Modal
        variant="drawer"
        open={Boolean(reviewCollab)}
        onClose={() => setReviewCollab(null)}
        title={`Milestone Review — ${reviewCollab?.creator_name || ''}`}
        subtitle={reviewCollab?.campaign_title}
      >
        {reviewCollab && (
          <div className="space-y-4">
            {(reviewCollab.milestones || []).map((ms) => (
              <div
                key={ms.id}
                className="p-4 rounded-2xl border border-[#18392E]/15 dark:border-[#A3E635]/25 bg-white/65 dark:bg-[#18392E]/65 backdrop-blur-md space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-extrabold text-sm">
                      {ms.stage === 'DRAFT_SCRIPT' ? 'Stage 1: Draft Script' : 'Stage 2: Final Video'} ({ms.percentage}%)
                    </h4>
                    <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] tabular-nums">
                      Escrow Release: {formatINR(ms.amount)}
                      {ms.stage === 'FINAL_VIDEO' && ` (Net ${formatINR(Number(ms.amount) - Number(reviewCollab.platform_fee))} after 10% fee)`}
                    </p>
                  </div>
                  <StatusBadge status={ms.status} />
                </div>

                {ms.submission_url ? (
                  <a
                    href={ms.submission_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64952B] dark:text-[#D6FF78] hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    {ms.submission_url}
                  </a>
                ) : (
                  <p className="text-xs opacity-60 italic">Creator has not submitted this milestone yet.</p>
                )}

                {ms.feedback_notes && (
                  <p className="text-xs bg-white/80 dark:bg-[#061F20]/70 p-2.5 rounded-lg border border-[#18392E]/15 dark:border-[#A3E635]/20">
                    <span className="font-bold">Notes:</span> {ms.feedback_notes}
                  </p>
                )}

                {ms.status === 'SUBMITTED' && reviewCollab.status === 'ACTIVE' && (
                  <div className="space-y-2.5 pt-2 border-t border-[#18392E]/15 dark:border-[#A3E635]/20">
                    <textarea
                      rows={2}
                      value={feedbackMap[ms.id] || ''}
                      onChange={(e) => setFeedbackMap((m) => ({ ...m, [ms.id]: e.target.value }))}
                      placeholder="Optional approval note or revision instructions..."
                      className={inputCls}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleMilestoneReview(ms.id, 'approve')}
                        disabled={busy}
                        className="btn-magic btn-magic-primary px-4 py-2 rounded-xl text-xs font-extrabold"
                      >
                        Approve &amp; Release {ms.percentage}%
                      </button>
                      <button
                        onClick={() => handleMilestoneReview(ms.id, 'request_revision')}
                        disabled={busy}
                        className="btn-magic btn-magic-secondary px-4 py-2 rounded-xl text-xs font-bold"
                      >
                        Request Revision
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Raise Dispute Modal */}
      <Modal
        open={Boolean(disputeCollab)}
        onClose={() => setDisputeCollab(null)}
        title="Raise Escrow Dispute"
        subtitle={`Campaign: ${disputeCollab?.campaign_title || ''}`}
      >
        <form onSubmit={handleRaiseDispute} className="space-y-4">
          <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
            Raising a dispute freezes milestone payouts and escalates remaining locked escrow to the Admin Arbitration Desk.
          </p>
          <textarea
            rows={4}
            required
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="Describe the missed deliverable or contract discrepancy..."
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="btn-magic w-full py-3 rounded-xl bg-rose-600 text-white font-extrabold text-sm hover:bg-rose-700"
          >
            {busy ? 'Submitting...' : 'Escalate Dispute to Admin'}
          </button>
        </form>
      </Modal>
    </AppShell>
  );
}
