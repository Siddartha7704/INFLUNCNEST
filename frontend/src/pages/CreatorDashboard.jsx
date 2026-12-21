import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  BadgeCheck,
  Briefcase,
  Clock,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Layers,
  Send,
  ShieldAlert,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import EscrowPipelineStepper from '../components/EscrowPipelineStepper';
import api, { extractErrorMessage, formatINR } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function CreatorDashboard() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState('collaborations');
  const [collaborations, setCollaborations] = useState([]);
  const [openCampaigns, setOpenCampaigns] = useState([]);
  const [wallet, setWallet] = useState({ available_balance: '0.00', escrow_locked_balance: '0.00', transactions: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [submitTarget, setSubmitTarget] = useState(null);
  const [submissionUrl, setSubmissionUrl] = useState('');

  const [disputeCollab, setDisputeCollab] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');

  const [applyTarget, setApplyTarget] = useState(null);
  const [applyForm, setApplyForm] = useState({ proposed_amount: '', pitch_message: '' });

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    display_name: '',
    niche: 'TECH',
    platform: 'YOUTUBE',
    channel_url: '',
    followers_count: '',
    engagement_rate: '',
    base_price: '',
  });

  const [withdrawAmount, setWithdrawAmount] = useState('5000');

  const fetchAll = useCallback(async () => {
    try {
      const [collabRes, campRes, walletRes] = await Promise.all([
        api.get('/collaborations/'),
        api.get('/campaigns/'),
        api.get('/wallet/'),
      ]);
      setCollaborations(collabRes.data);
      setOpenCampaigns(campRes.data);
      setWallet(walletRes.data);
    } catch (err) {
      showToast('error', extractErrorMessage(err, 'Failed to load Creator dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (user?.creator_profile) {
      const cp = user.creator_profile;
      setProfileForm({
        display_name: cp.display_name || '',
        niche: cp.niche || 'TECH',
        platform: cp.platform || 'YOUTUBE',
        channel_url: cp.channel_url || '',
        followers_count: String(cp.followers_count || 0),
        engagement_rate: String(cp.engagement_rate || '0.00'),
        base_price: String(cp.base_price || '0.00'),
      });
    }
  }, [user]);

  const handleRespondInvite = async (collabId, action) => {
    setBusy(true);
    try {
      await api.post(`/collaborations/${collabId}/respond/`, { action });
      await Promise.all([fetchAll(), refreshUser()]);
      showToast(
        'success',
        action === 'accept'
          ? 'Invitation accepted! 100% escrow locked & 30%/70% milestones created.'
          : 'Invitation declined.'
      );
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const openApplyDrawer = (campaign) => {
    setApplyTarget(campaign);
    setApplyForm({
      proposed_amount: String(user?.creator_profile?.base_price || campaign.total_budget || '25000'),
      pitch_message: '',
    });
  };

  const handleApplyCampaign = async (e) => {
    e.preventDefault();
    if (!applyTarget) return;
    setBusy(true);
    try {
      await api.post(`/campaigns/${applyTarget.id}/apply/`, {
        proposed_amount: applyForm.proposed_amount,
        pitch_message: applyForm.pitch_message,
      });
      const title = applyTarget.title;
      setApplyTarget(null);
      await fetchAll();
      showToast('success', `Promotion request sent to ${title}!`);
      setTab('collaborations');
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitMilestone = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/milestones/${submitTarget.id}/submit/`, { submission_url: submissionUrl });
      setSubmitTarget(null);
      setSubmissionUrl('');
      await fetchAll();
      showToast('success', 'Deliverable URL submitted to Brand for review!');
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/wallet/withdraw/', { amount: withdrawAmount });
      await Promise.all([fetchAll(), refreshUser()]);
      showToast('success', `Withdrew ${formatINR(withdrawAmount)} to your linked bank account.`);
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch('/auth/profile/', profileForm);
      setShowProfileModal(false);
      await refreshUser();
      showToast('success', 'Creator profile updated!');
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
      showToast('info', 'Dispute submitted to Admin Arbitration Desk.');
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

  const cp = user?.creator_profile;
  const invites = collaborations.filter((c) => c.status === 'INVITED');
  const pipelineEscrow = collaborations
    .filter((c) => c.status === 'ACTIVE')
    .reduce((sum, c) => {
      const unpaid = (c.milestones || [])
        .filter((m) => m.status !== 'APPROVED')
        .reduce((s, m) => s + Number(m.amount || 0), 0);
      return sum + unpaid;
    }, 0);

  const navItems = [
    { id: 'collaborations', label: 'My Collaborations', icon: Layers, badge: invites.length },
    { id: 'campaigns', label: 'Open Campaigns', icon: Compass, badge: openCampaigns.length },
    { id: 'wallet', label: 'Earnings & Payouts', icon: Wallet },
  ];

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/80 dark:bg-[#061F20]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#64952B] dark:focus:ring-[#A3E635]';

  return (
    <AppShell
      portalLabel="Creator Partner Portal"
      title={cp?.display_name || user?.full_name}
      subtitle={`${cp?.platform || ''} • ${cp?.niche || ''} • Base Rate: ${formatINR(cp?.base_price || 0)}`}
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      headerActions={
        <>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/75 dark:bg-[#18392E]/70 backdrop-blur-md text-xs">
            <BadgeCheck className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
            <span className="font-bold text-[#3A5D4D] dark:text-[#B8D4C8]">KYC:</span>
            <StatusBadge status={cp?.kyc_status || 'PENDING'} />
          </div>
          <button
            onClick={() => setShowProfileModal(true)}
            className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Profile
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="glass-card-hover p-5 bg-[#18392E] dark:bg-[#18392E]/85 text-[#F8FAFC] border-[#A3E635]/40">
            <div className="flex items-center justify-between text-xs font-semibold text-[#B8D4C8]">
              <span>Available Earnings</span>
              <Wallet className="w-4 h-4 text-[#A3E635]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums text-[#F8FAFC]">
              {formatINR(wallet.available_balance)}
            </p>
            <button
              onClick={() => setTab('wallet')}
              className="text-xs font-bold text-[#D6FF78] hover:underline mt-1"
            >
              Withdraw to bank →
            </button>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-[#64952B] dark:border-l-[#D6FF78]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>In-Escrow Pipeline</span>
              <Clock className="w-4 h-4 text-[#64952B] dark:text-[#D6FF78]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">{formatINR(pipelineEscrow)}</p>
            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1">Locked by Brands on active deals</p>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-[#64952B] dark:border-l-[#A3E635]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Engagement Rate</span>
              <TrendingUp className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">{cp?.engagement_rate || '0.00'}%</p>
            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1">
              {((cp?.followers_count || 0) / 1000).toFixed(0)}K followers on {cp?.platform}
            </p>
          </div>
        </div>

        {/* Pending Invitations Spotlight */}
        {invites.length > 0 && (
          <div className="glass-card p-5 space-y-3 border-[#64952B]/40 dark:border-[#A3E635]/40">
            <h2 className="text-sm font-extrabold flex items-center gap-2 text-[#64952B] dark:text-[#D6FF78]">
              <Briefcase className="w-4 h-4" />
              Pending Brand Invitations ({invites.length})
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="glass-card-hover p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#64952B] dark:text-[#A3E635]">
                        {inv.brand_company}
                      </span>
                      <StatusBadge status={inv.status} />
                    </div>
                    <h3 className="font-extrabold text-sm mt-1">{inv.campaign_title}</h3>
                    <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1 tabular-nums">
                      Escrow Offer: <span className="font-extrabold text-[#18392E] dark:text-[#F8FAFC]">{formatINR(inv.agreed_amount)}</span> • Net 90%: <span className="text-[#64952B] dark:text-[#D6FF78] font-bold">{formatINR(inv.net_creator_payout)}</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRespondInvite(inv.id, 'accept')}
                      disabled={busy}
                      className="btn-magic btn-magic-primary flex-1 py-2 rounded-xl text-xs font-extrabold"
                    >
                      Accept &amp; Lock Escrow
                    </button>
                    <button
                      onClick={() => handleRespondInvite(inv.id, 'reject')}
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

        {loading ? (
          <div className="glass-card p-12 text-center text-sm opacity-70">Loading creator workspace...</div>
        ) : (
          <>
            {tab === 'collaborations' && (
              <div className="space-y-4">
                {collaborations.length === 0 ? (
                  <div className="glass-card p-10 text-center text-sm opacity-70">
                    No collaborations yet. Brand invitations will appear here.
                  </div>
                ) : (
                  collaborations.map((col) => {
                    const openDispute = (col.disputes || []).find((d) => d.status === 'OPEN');
                    const draftApproved = (col.milestones || []).find((m) => m.stage === 'DRAFT_SCRIPT')?.status === 'APPROVED';

                    return (
                      <div key={col.id} className="glass-card-hover p-5 sm:p-6 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-extrabold">{col.campaign_title}</h3>
                              <StatusBadge status={col.status} />
                              {openDispute && <StatusBadge status="DISPUTED" />}
                            </div>
                            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1 tabular-nums">
                              Brand: <span className="font-bold text-[#18392E] dark:text-[#F8FAFC]">{col.brand_company}</span> • Escrow: {formatINR(col.agreed_amount)} • Net Payout: {formatINR(col.net_creator_payout)}
                            </p>
                            {col.status === 'APPLIED' && (
                              <p className="text-xs text-[#64952B] dark:text-[#D6FF78] font-semibold mt-1">
                                Promotion proposal sent — awaiting Brand acceptance &amp; escrow lock.
                                {col.pitch_message && ` Pitch: "${col.pitch_message}"`}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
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

                        {col.milestones?.length > 0 && (
                          <div className="grid md:grid-cols-2 gap-4 pt-2">
                            {col.milestones.map((ms) => {
                              const canSubmit =
                                col.status === 'ACTIVE' &&
                                !openDispute &&
                                ms.status !== 'APPROVED' &&
                                (ms.stage === 'DRAFT_SCRIPT' || draftApproved);
                              return (
                                <div
                                  key={ms.id}
                                  className="p-4 rounded-2xl bg-[#B4E4AE]/30 dark:bg-[#061F20]/50 border border-[#18392E]/15 dark:border-[#A3E635]/20 space-y-2.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-sm font-extrabold">
                                        {ms.stage === 'DRAFT_SCRIPT' ? 'Stage 1: Draft Script' : 'Stage 2: Final Video'} ({ms.percentage}%)
                                      </p>
                                      <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] tabular-nums">
                                        Gross Milestone: {formatINR(ms.amount)}
                                      </p>
                                    </div>
                                    <StatusBadge status={ms.status} />
                                  </div>

                                  {ms.submission_url && (
                                    <a
                                      href={ms.submission_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-bold text-[#64952B] dark:text-[#D6FF78] hover:underline break-all"
                                    >
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                      {ms.submission_url}
                                    </a>
                                  )}

                                  {ms.feedback_notes && (
                                    <p className="text-xs bg-white/80 dark:bg-[#18392E]/80 p-2.5 rounded-lg border border-[#18392E]/15 dark:border-[#A3E635]/20">
                                      <span className="font-bold">Brand Feedback:</span> {ms.feedback_notes}
                                    </p>
                                  )}

                                  {canSubmit && (
                                    <button
                                      onClick={() => {
                                        setSubmitTarget(ms);
                                        setSubmissionUrl(ms.submission_url || '');
                                      }}
                                      className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold"
                                    >
                                      <Upload className="w-3.5 h-3.5" />
                                      {ms.status === 'REVISION_REQUESTED' ? 'Resubmit Deliverable' : 'Submit Deliverable URL'}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'campaigns' && (
              <div className="grid md:grid-cols-2 gap-5">
                {openCampaigns.map((camp) => (
                  <div key={camp.id} className="glass-card-hover p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-extrabold text-[#64952B] dark:text-[#A3E635]">
                            {camp.brand_company}
                          </span>
                          <h3 className="text-lg font-extrabold">{camp.title}</h3>
                        </div>
                        <StatusBadge status={camp.status} />
                      </div>
                      <p className="text-sm text-[#3A5D4D] dark:text-[#B8D4C8]">{camp.description}</p>
                    </div>

                    <div className="pt-3 border-t border-[#18392E]/15 dark:border-[#A3E635]/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-semibold text-[#3A5D4D] dark:text-[#B8D4C8] block">
                          Niche: {camp.niche} • Deadline: {camp.deadline}
                        </span>
                        <span className="font-extrabold text-sm tabular-nums">
                          Budget: {formatINR(camp.total_budget)}
                        </span>
                      </div>

                      {camp.my_collaboration_status ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold opacity-75">Proposal:</span>
                          <StatusBadge status={camp.my_collaboration_status} />
                        </div>
                      ) : (
                        <button
                          onClick={() => openApplyDrawer(camp)}
                          className="btn-magic btn-magic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send Promotion Request
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'wallet' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 glass-card p-6 space-y-4 h-fit">
                  <h3 className="text-lg font-extrabold">Withdraw Earnings</h3>
                  <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
                    Available Balance: <span className="font-extrabold text-[#64952B] dark:text-[#D6FF78]">{formatINR(wallet.available_balance)}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setWithdrawAmount(String(preset))}
                        className="btn-magic btn-magic-secondary px-3 py-1.5 rounded-lg text-xs font-bold"
                      >
                        {formatINR(preset)}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(String(wallet.available_balance || 0))}
                      className="btn-magic px-3 py-1.5 rounded-lg text-xs font-bold border border-[#64952B]/40 dark:border-[#A3E635]/40 text-[#64952B] dark:text-[#D6FF78]"
                    >
                      Max
                    </button>
                  </div>
                  <form onSubmit={handleWithdraw} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Withdrawal Amount (INR)</label>
                      <input
                        type="number"
                        min="100"
                        required
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        className={`${inputCls} font-extrabold`}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-magic btn-magic-primary w-full py-2.5 rounded-xl font-extrabold text-sm inline-flex items-center justify-center gap-2"
                    >
                      <ArrowDownToLine className="w-4 h-4" />
                      {busy ? 'Processing...' : 'Withdraw to Bank'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-8 glass-card overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#18392E]/15 dark:border-[#A3E635]/20 flex items-center justify-between">
                    <h3 className="font-extrabold">Payout &amp; Withdrawal Ledger</h3>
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

      {/* Milestone Submission Drawer */}
      <Modal
        variant="drawer"
        open={Boolean(submitTarget)}
        onClose={() => setSubmitTarget(null)}
        title={`Submit ${submitTarget?.stage === 'DRAFT_SCRIPT' ? 'Draft Script (30%)' : 'Final Video (70%)'}`}
        subtitle="Paste your Google Doc, YouTube unlisted, or Drive review link"
      >
        <form onSubmit={handleSubmitMilestone} className="space-y-4">
          <div className="p-4 rounded-xl bg-[#64952B]/15 dark:bg-[#A3E635]/15 border border-[#64952B]/35 dark:border-[#A3E635]/35 text-xs">
            Approving this stage triggers automatic payout of{' '}
            <span className="font-extrabold text-[#64952B] dark:text-[#D6FF78]">
              {formatINR(submitTarget?.amount || 0)}
            </span>{' '}
            (subject to 10% platform fee on Final Video).
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Deliverable URL</label>
            <input
              type="url"
              required
              value={submissionUrl}
              onChange={(e) => setSubmissionUrl(e.target.value)}
              placeholder="https://youtu.be/your-deliverable-link"
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm"
          >
            {busy ? 'Submitting...' : 'Submit for Brand Approval'}
          </button>
        </form>
      </Modal>

      {/* Edit Creator Profile Drawer */}
      <Modal
        variant="drawer"
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        title="Update Creator Profile"
        subtitle="Keep your metrics & base rate updated for Brand Match Scores"
      >
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Display Name</label>
            <input
              type="text"
              required
              value={profileForm.display_name}
              onChange={(e) => setProfileForm((p) => ({ ...p, display_name: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Niche</label>
              <select
                value={profileForm.niche}
                onChange={(e) => setProfileForm((p) => ({ ...p, niche: e.target.value }))}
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
              <label className="block text-xs font-semibold mb-1">Platform</label>
              <select
                value={profileForm.platform}
                onChange={(e) => setProfileForm((p) => ({ ...p, platform: e.target.value }))}
                className={inputCls}
              >
                <option value="YOUTUBE">YouTube</option>
                <option value="INSTAGRAM">Instagram</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Channel URL</label>
            <input
              type="url"
              value={profileForm.channel_url}
              onChange={(e) => setProfileForm((p) => ({ ...p, channel_url: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Followers</label>
              <input
                type="number"
                value={profileForm.followers_count}
                onChange={(e) => setProfileForm((p) => ({ ...p, followers_count: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Eng. %</label>
              <input
                type="number"
                step="0.01"
                value={profileForm.engagement_rate}
                onChange={(e) => setProfileForm((p) => ({ ...p, engagement_rate: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Base INR</label>
              <input
                type="number"
                value={profileForm.base_price}
                onChange={(e) => setProfileForm((p) => ({ ...p, base_price: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm"
          >
            {busy ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </Modal>

      {/* Send Promotion Request Drawer */}
      <Modal
        variant="drawer"
        open={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        title={`Promote: ${applyTarget?.title || ''}`}
        subtitle={`Brand: ${applyTarget?.brand_company || ''} • Budget: ${formatINR(applyTarget?.total_budget || 0)}`}
      >
        <form onSubmit={handleApplyCampaign} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Your Proposed Sponsorship Rate (INR)</label>
            <input
              type="number"
              min="500"
              required
              value={applyForm.proposed_amount}
              onChange={(e) => setApplyForm((f) => ({ ...f, proposed_amount: e.target.value }))}
              className={`${inputCls} font-extrabold`}
            />
            <p className="text-[11px] text-[#3A5D4D] dark:text-[#B8D4C8] mt-1 tabular-nums">
              Estimated Net Payout (90% after 10% escrow fee):{' '}
              <span className="font-bold text-[#64952B] dark:text-[#D6FF78]">
                {formatINR(Number(applyForm.proposed_amount || 0) * 0.9)}
              </span>
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Promotion Pitch &amp; Content Plan</label>
            <textarea
              rows={4}
              required
              value={applyForm.pitch_message}
              onChange={(e) => setApplyForm((f) => ({ ...f, pitch_message: e.target.value }))}
              placeholder="Explain how you will promote this brand campaign (format, hook, timeline, audience fit)..."
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="btn-magic btn-magic-primary w-full py-3 rounded-xl font-extrabold text-sm"
          >
            {busy ? 'Sending Proposal...' : 'Send Promotion Request to Brand'}
          </button>
        </form>
      </Modal>

      {/* Raise Dispute Modal */}
      <Modal
        open={Boolean(disputeCollab)}
        onClose={() => setDisputeCollab(null)}
        title="Raise Escrow Dispute"
        subtitle={`Campaign: ${disputeCollab?.campaign_title || ''}`}
      >
        <form onSubmit={handleRaiseDispute} className="space-y-4">
          <textarea
            rows={4}
            required
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="Describe why this collaboration needs Admin escrow arbitration..."
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="btn-magic w-full py-3 rounded-xl bg-rose-600 text-white font-extrabold text-sm hover:bg-rose-700"
          >
            {busy ? 'Submitting...' : 'Submit Dispute'}
          </button>
        </form>
      </Modal>
    </AppShell>
  );
}
