import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Coins,
  FileSpreadsheet,
  Lock,
  Scale,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AppShell from '../components/AppShell';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import api, { extractErrorMessage, formatINR } from '../api/axios';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const { theme } = useTheme();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [kycFilter, setKycFilter] = useState('ALL');
  const [kycSearch, setKycSearch] = useState('');
  const [txFilter, setTxFilter] = useState('ALL');
  const [txSearch, setTxSearch] = useState('');

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  const fetchOverview = useCallback(async () => {
    try {
      const res = await api.get('/admin/overview/');
      setData(res.data);
    } catch (err) {
      showToast('error', extractErrorMessage(err, 'Failed to load Admin Console.'));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleKYC = async (creatorId, kycStatus) => {
    setBusy(true);
    try {
      await api.patch(`/admin/creators/${creatorId}/kyc/`, { kyc_status: kycStatus });
      await fetchOverview();
      showToast('success', `Creator KYC updated to ${kycStatus}.`);
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResolveDispute = async (resolution) => {
    if (!resolveTarget) return;
    setBusy(true);
    try {
      await api.post(`/admin/disputes/${resolveTarget.id}/resolve/`, {
        resolution,
        admin_resolution: resolutionNotes,
      });
      setResolveTarget(null);
      setResolutionNotes('');
      await fetchOverview();
      showToast(
        'success',
        resolution === 'refund_brand'
          ? 'Dispute resolved: remaining escrow refunded to Brand wallet.'
          : 'Dispute resolved: net payout released to Creator wallet.'
      );
    } catch (err) {
      showToast('error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const stats = data?.stats || {};

  const filteredCreators = (data?.all_creators || []).filter((c) => {
    if (kycFilter !== 'ALL' && c.kyc_status !== kycFilter) return false;
    if (kycSearch) {
      const q = kycSearch.toLowerCase();
      return (
        c.display_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.niche.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredTx = (data?.transactions || []).filter((tx) => {
    if (txFilter !== 'ALL' && tx.tx_type !== txFilter) return false;
    if (txSearch) {
      const q = txSearch.toLowerCase();
      return (
        (tx.user_email || '').toLowerCase().includes(q) ||
        (tx.user_name || '').toLowerCase().includes(q) ||
        (tx.description || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const navItems = [
    { id: 'overview', label: 'Analytics & Volume', icon: BarChart3 },
    { id: 'kyc', label: 'Creator KYC Queue', icon: UserCheck, badge: stats.pending_kyc_count || 0 },
    { id: 'disputes', label: 'Dispute Arbitration', icon: Scale, badge: stats.open_disputes_count || 0 },
    { id: 'audit', label: 'Audit Ledger', icon: FileSpreadsheet },
  ];

  const inputCls =
    'px-3.5 py-2 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/80 dark:bg-[#061F20]/70 text-xs focus:outline-none focus:ring-2 focus:ring-[#64952B] dark:focus:ring-[#A3E635]';

  return (
    <AppShell
      portalLabel="Platform Governance"
      title="INFLUN‘C’NEST Admin Console"
      subtitle="Real-time MySQL Escrow Audit, KYC Verification & Dispute Arbitration"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="space-y-6">
        {/* Admin KPI Strip */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card-hover p-5 bg-[#18392E] dark:bg-[#18392E]/85 text-[#F8FAFC] border-[#A3E635]/40">
            <div className="flex items-center justify-between text-xs font-semibold text-[#B8D4C8]">
              <span>Total Escrow Volume</span>
              <Lock className="w-4 h-4 text-[#D6FF78]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums text-[#F8FAFC]">
              {formatINR(stats.total_escrow_volume || 0)}
            </p>
            <p className="text-xs text-[#B8D4C8] mt-1 tabular-nums">
              Locked now: {formatINR(stats.total_locked_escrow || 0)}
            </p>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-[#64952B] dark:border-l-[#A3E635]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Platform Fees (10%)</span>
              <Coins className="w-4 h-4 text-[#64952B] dark:text-[#A3E635]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">
              {formatINR(stats.platform_fees_earned || 0)}
            </p>
            <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] mt-1">
              {stats.completed_collaborations_count || 0} settled contracts
            </p>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-[#64952B] dark:border-l-[#D6FF78]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Pending Creator KYC</span>
              <UserCheck className="w-4 h-4 text-[#64952B] dark:text-[#D6FF78]" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">{stats.pending_kyc_count || 0}</p>
            <button
              onClick={() => setTab('kyc')}
              className="text-xs font-bold text-[#64952B] dark:text-[#A3E635] hover:underline mt-1"
            >
              Review queue →
            </button>
          </div>

          <div className="glass-card-hover p-5 border-l-4 border-l-rose-500">
            <div className="flex items-center justify-between text-xs font-semibold text-[#3A5D4D] dark:text-[#B8D4C8]">
              <span>Open Disputes</span>
              <Scale className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-2xl font-extrabold mt-2 tabular-nums">{stats.open_disputes_count || 0}</p>
            <button
              onClick={() => setTab('disputes')}
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline mt-1"
            >
              Arbitrate now →
            </button>
          </div>
        </div>

        {loading ? (
          <div className="glass-card p-12 text-center text-sm opacity-70">Loading platform analytics...</div>
        ) : (
          <>
            {tab === 'overview' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 glass-card p-6">
                  <div className="mb-4">
                    <h3 className="text-lg font-extrabold">Escrow Volume &amp; Platform Revenue by Niche</h3>
                    <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
                      Active + Completed sponsorship settlements (INR)
                    </p>
                  </div>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data?.chart_data || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? 'rgba(163,230,53,0.12)' : 'rgba(24,57,46,0.12)'} />
                        <XAxis dataKey="niche" tick={{ fontSize: 12, fill: theme === 'dark' ? '#F8FAFC' : '#18392E' }} />
                        <YAxis tick={{ fontSize: 12, fill: theme === 'dark' ? '#B8D4C8' : '#3A5D4D' }} />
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
                        <Legend />
                        <Bar dataKey="escrow_volume" name="Escrow Volume" fill={theme === 'dark' ? '#D6FF78' : '#18392E'} radius={[6, 6, 0, 0]} />
                        <Bar dataKey="platform_fees" name="Platform Fees (10%)" fill={theme === 'dark' ? '#A3E635' : '#64952B'} radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-4">
                  <div className="glass-card p-5 space-y-3">
                    <h3 className="font-extrabold text-sm">Live Operations Queue</h3>
                    <button
                      onClick={() => setTab('kyc')}
                      className="btn-magic w-full p-3.5 rounded-xl bg-[#B4E4AE]/40 dark:bg-[#061F20]/55 border border-[#64952B]/30 dark:border-[#A3E635]/30 flex items-center justify-between"
                    >
                      <span className="text-xs font-bold">Pending KYC Creators</span>
                      <span className="text-sm font-extrabold text-[#64952B] dark:text-[#D6FF78]">
                        {stats.pending_kyc_count || 0}
                      </span>
                    </button>
                    <button
                      onClick={() => setTab('disputes')}
                      className="btn-magic w-full p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between"
                    >
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-300">Open Escrow Disputes</span>
                      <span className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                        {stats.open_disputes_count || 0}
                      </span>
                    </button>
                    <div className="p-3.5 rounded-xl bg-[#64952B]/15 dark:bg-[#A3E635]/15 border border-[#64952B]/30 dark:border-[#A3E635]/30 flex items-center justify-between">
                      <span className="text-xs font-bold">Active Collaborations</span>
                      <span className="text-sm font-extrabold text-[#64952B] dark:text-[#A3E635]">
                        {stats.active_collaborations_count || 0}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'kyc' && (
              <div className="space-y-4">
                <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {['ALL', 'PENDING', 'VERIFIED', 'REJECTED'].map((st) => (
                      <button
                        key={st}
                        onClick={() => setKycFilter(st)}
                        className={`btn-magic px-3 py-1.5 rounded-lg text-xs font-bold ${
                          kycFilter === st ? 'btn-magic-primary' : 'btn-magic-secondary'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 opacity-50 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={kycSearch}
                      onChange={(e) => setKycSearch(e.target.value)}
                      placeholder="Filter creators..."
                      className={`${inputCls} pl-8 w-full sm:w-64`}
                    />
                  </div>
                </div>

                <div className="glass-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#B4E4AE]/35 dark:bg-[#061F20]/60 text-[#3A5D4D] dark:text-[#B8D4C8] uppercase">
                        <tr>
                          <th className="px-4 py-3">Creator</th>
                          <th className="px-4 py-3">Platform &amp; Niche</th>
                          <th className="px-4 py-3">Audience</th>
                          <th className="px-4 py-3">KYC Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#18392E]/10 dark:divide-[#A3E635]/15">
                        {filteredCreators.map((c) => (
                          <tr key={c.id} className="hover:bg-[#B4E4AE]/20 dark:hover:bg-[#18392E]/60 transition">
                            <td className="px-4 py-3">
                              <p className="font-extrabold">{c.display_name}</p>
                              <p className="text-[#3A5D4D] dark:text-[#B8D4C8]">{c.email}</p>
                            </td>
                            <td className="px-4 py-3">{c.platform} • {c.niche}</td>
                            <td className="px-4 py-3 tabular-nums">
                              {(c.followers_count / 1000).toFixed(0)}K • {c.engagement_rate}% eng.
                            </td>
                            <td className="px-4 py-3"><StatusBadge status={c.kyc_status} /></td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex gap-2">
                                {c.kyc_status !== 'VERIFIED' && (
                                  <button
                                    onClick={() => handleKYC(c.id, 'VERIFIED')}
                                    disabled={busy}
                                    className="btn-magic btn-magic-primary inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-extrabold"
                                  >
                                    <BadgeCheck className="w-3.5 h-3.5" />
                                    Verify
                                  </button>
                                )}
                                {c.kyc_status !== 'REJECTED' && (
                                  <button
                                    onClick={() => handleKYC(c.id, 'REJECTED')}
                                    disabled={busy}
                                    className="btn-magic inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/30 font-bold hover:bg-rose-500/20"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    Reject
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'disputes' && (
              <div className="space-y-4">
                {(data?.disputes || []).length === 0 ? (
                  <div className="glass-card p-10 text-center text-sm opacity-70">
                    No disputes logged on the platform.
                  </div>
                ) : (
                  (data?.disputes || []).map((d) => (
                    <div
                      key={d.id}
                      className="glass-card-hover p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-extrabold text-base">
                            Dispute #{d.id} — {d.campaign_title}
                          </h3>
                          <StatusBadge status={d.status} />
                        </div>
                        <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8] tabular-nums">
                          Brand: <span className="font-bold text-[#18392E] dark:text-[#F8FAFC]">{d.brand_company}</span> vs. Creator:{' '}
                          <span className="font-bold text-[#18392E] dark:text-[#F8FAFC]">{d.creator_name}</span> • Contract: {formatINR(d.agreed_amount)}
                        </p>
                        <p className="text-xs text-[#3A5D4D] dark:text-[#B8D4C8]">
                          Raised by <span className="font-semibold">{d.raised_by_name}</span> ({d.raised_by_role})
                        </p>
                        <p className="text-sm bg-[#B4E4AE]/30 dark:bg-[#061F20]/55 p-3 rounded-xl border border-[#18392E]/15 dark:border-[#A3E635]/20 mt-2">
                          {d.reason}
                        </p>
                        {d.admin_resolution && (
                          <p className="text-xs text-[#18392E] dark:text-[#D6FF78] bg-[#64952B]/15 dark:bg-[#A3E635]/15 p-2.5 rounded-lg border border-[#64952B]/30 dark:border-[#A3E635]/30">
                            <span className="font-bold">Arbitration Ruling:</span> {d.admin_resolution}
                          </p>
                        )}
                      </div>

                      {d.status === 'OPEN' && (
                        <button
                          onClick={() => {
                            setResolveTarget(d);
                            setResolutionNotes('');
                          }}
                          className="btn-magic btn-magic-primary px-4 py-2.5 rounded-xl text-xs font-extrabold shrink-0"
                        >
                          Arbitrate Dispute
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'audit' && (
              <div className="space-y-4">
                <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {['ALL', 'DEPOSIT', 'ESCROW_LOCK', 'MILESTONE_RELEASE', 'WITHDRAWAL', 'REFUND'].map((t) => (
                      <button
                        key={t}
                        onClick={() => setTxFilter(t)}
                        className={`btn-magic px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                          txFilter === t ? 'btn-magic-primary' : 'btn-magic-secondary'
                        }`}
                      >
                        {t.replaceAll('_', ' ')}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 opacity-50 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search account or note..."
                      className={`${inputCls} pl-8 w-full sm:w-64`}
                    />
                  </div>
                </div>

                <div className="glass-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#B4E4AE]/35 dark:bg-[#061F20]/60 text-[#3A5D4D] dark:text-[#B8D4C8] uppercase">
                        <tr>
                          <th className="px-4 py-3">Type</th>
                          <th className="px-4 py-3">Account</th>
                          <th className="px-4 py-3">Campaign</th>
                          <th className="px-4 py-3">Description</th>
                          <th className="px-4 py-3 text-right">Amount</th>
                          <th className="px-4 py-3">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#18392E]/10 dark:divide-[#A3E635]/15">
                        {filteredTx.map((tx) => (
                          <tr key={tx.id} className="hover:bg-[#B4E4AE]/20 dark:hover:bg-[#18392E]/60 transition">
                            <td className="px-4 py-3"><StatusBadge status={tx.tx_type} /></td>
                            <td className="px-4 py-3">
                              <p className="font-bold">{tx.user_name}</p>
                              <p className="text-[#3A5D4D] dark:text-[#B8D4C8]">{tx.user_email} ({tx.user_role})</p>
                            </td>
                            <td className="px-4 py-3 text-[#3A5D4D] dark:text-[#B8D4C8]">{tx.campaign_title || '—'}</td>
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

      {/* Dispute Arbitration Drawer */}
      <Modal
        variant="drawer"
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Arbitrate Dispute #${resolveTarget?.id || ''}`}
        subtitle={`${resolveTarget?.brand_company || ''} vs ${resolveTarget?.creator_name || ''}`}
      >
        {resolveTarget && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#B4E4AE]/30 dark:bg-[#18392E]/70 border border-[#18392E]/15 dark:border-[#A3E635]/25 text-xs space-y-1.5">
              <p className="font-extrabold">Dispute Statement</p>
              <p className="text-[#3A5D4D] dark:text-[#B8D4C8] leading-relaxed">{resolveTarget.reason}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Admin Resolution Ruling Notes</label>
              <textarea
                rows={4}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Document evidence reviewed and settlement decision..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#18392E]/20 dark:border-[#A3E635]/25 bg-white/80 dark:bg-[#061F20]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#64952B] dark:focus:ring-[#A3E635]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => handleResolveDispute('refund_brand')}
                disabled={busy}
                className="btn-magic btn-magic-secondary py-3 px-4 rounded-xl text-xs font-extrabold"
              >
                Refund Remaining Escrow to Brand
              </button>
              <button
                onClick={() => handleResolveDispute('release_creator')}
                disabled={busy}
                className="btn-magic btn-magic-primary py-3 px-4 rounded-xl text-xs font-extrabold"
              >
                Release Net Escrow to Creator
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
