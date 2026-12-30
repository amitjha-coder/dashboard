'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Image from 'next/image';
import {
  Coins,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Calendar,
  CreditCard,
  User,
  MapPin,
  Clock,
  CheckCircle2,
  RefreshCw,
  Search,
  ExternalLink,
  ChevronRight,
  Loader2,
  X,
  Package,
  AlertTriangle,
  Copy,
  Link2,
  Wallet,
  Ban,
  Layers,
  Activity,
  Lock,
  SearchX,
} from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Dialog, DialogContent, DialogTitle } from '../../../../components/ui/dialog';
import { toast } from 'react-toastify';
import { BACKEND_URL, adminAuthHeaders, backendLogin, saveAdminToken } from '../../../../lib/adminSession';

const AUTH_MESSAGE = 'Enter your Lock & Key password to view plans. It stays unlocked for 12 hours.';

// 401/403 from the backend's admin token check -> message to show, else ''.
async function authErrorFrom(res) {
  if (res.status !== 401 && res.status !== 403 && res.status !== 503) return '';
  if (res.status === 403) return 'Your dashboard role cannot view Lock & Key plans.';
  const body = await res.json().catch(() => ({}));
  if (res.status === 503) return body?.error === 'Admin API is not configured' ? 'Lock & Key admin login is not set up on the backend yet.' : '';
  return AUTH_MESSAGE;
}

function fmtPrice(val) {
  if (val === null || val === undefined) return '0';
  return Number(val).toLocaleString('en-IN');
}

// Icon chip colours for the KPI cards, by meaning.
const TONE_CHIP = {
  neutral: 'bg-hairline-soft text-ink-soft',
  ok: 'bg-ok-bg text-ok-fg',
  bad: 'bg-bad-bg text-bad-fg',
  purple: 'bg-purple-50 text-purple-700',
};

// The live website page where the customer manages and pays this plan: the page the order page's
// "Manage in Double Gold" button opens, with the plan expanded. It asks them to sign in first.
// Always the live site, never UAT. It answers 404 until Lock & Key (lucira-frontend dgrp-master) is deployed there.
const DGRP_WEBSITE = 'https://www.lucirajewelry.com';
const planPayUrl = (plan) => `${DGRP_WEBSITE}/admin/digi-gold?plan=${encodeURIComponent(plan?.plan_code || '')}`;

async function copyText(text, message = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error('Could not copy. Select the text and copy it manually.');
  }
}

const PAID_STATUSES = ['completed', 'dispatched', 'delivered'];

function planStatusLabel(plan) {
  const status = plan?.financials?.status;
  if (status === 'pre_closed') return 'Pre-Closed';
  if (status === 'completed') return 'Fully Paid';
  if (status === 'dispatched') return 'Dispatched';
  if (status === 'delivered') return 'Delivered';
  if (status === 'cancelled') return 'Cancelled';
  const all = plan?.installments || [];
  return `${all.filter((i) => i.status === 'paid').length}/${all.length || 1} Paid`;
}

function planStatusTone(plan) {
  const status = plan?.financials?.status;
  if (PAID_STATUSES.includes(status)) return 'border-emerald-200 bg-ok-bg text-ok-fg';
  if (status === 'pre_closed') return 'border-purple-200 bg-purple-50 text-purple-700';
  if (status === 'cancelled') return 'border-red-200 bg-bad-bg text-bad-fg';
  return 'border-amber-200 bg-warn-bg text-warn-fg';
}

function fmtDate(str) {
  if (!str) return '—';
  const d = new Date(str);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function DgrpAdminPage() {
  const [plans, setPlans] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  // Selected plan for detail modal
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const baseUrl = BACKEND_URL;
  const [authError, setAuthError] = useState('');

  // Unlock in place: get a backend token with the Lock & Key password without leaving the session.
  const [unlockUser, setUnlockUser] = useState('admin');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  useEffect(() => {
    const role = localStorage.getItem('lucira_admin_role');
    if (role === 'admin' || role === 'cro') setUnlockUser(role);
  }, []);

  const fetchData = useCallback(async ({ forceSync = false } = {}) => {
    try {
      setLoading(true);
      const syncQs = forceSync ? '&force=1' : '';
      const [statsRes, plansRes] = await Promise.all([
        fetch(`${baseUrl}/api/dgrp/admin/stats${forceSync ? '?force=1' : ''}`, { headers: adminAuthHeaders() }),
        fetch(`${baseUrl}/api/dgrp/admin/plans?status=${statusFilter}&search=${encodeURIComponent(search)}&limit=100${syncQs}`, { headers: adminAuthHeaders() })
      ]);

      const authMsg = (await authErrorFrom(statsRes)) || (await authErrorFrom(plansRes));
      if (authMsg) {
        setAuthError(authMsg);
        return;
      }

      // Any other failure (e.g. 404 when the backend has no Lock & Key routes) must not look like
      // "no plans": show which backend failed and how.
      const failed = [statsRes, plansRes].find((r) => !r.ok);
      if (failed) {
        setStats(null);
        setPlans([]);
        setAuthError(
          failed.status === 404
            ? `The backend at ${baseUrl} has no Lock & Key routes (404). It may be running an older build without DGRP, or the dashboard is pointing at the wrong backend.`
            : `Could not load Lock & Key data from ${baseUrl} (HTTP ${failed.status}).`
        );
        return;
      }
      setAuthError('');

      const statsData = await statsRes.json();
      setStats(statsData);
      const plansData = await plansRes.json();
      setPlans(plansData.plans || []);
    } catch (err) {
      console.error('Failed to load DGRP admin data:', err);
      setAuthError(`Could not reach the backend at ${baseUrl}. Check that it is running and reachable.`);
      toast.error('Failed to load DGRP data');
    } finally {
      setLoading(false);
    }
  }, [baseUrl, statusFilter, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!unlockUser.trim() || !unlockPassword) return;
    setUnlocking(true);
    setUnlockError('');
    const session = await backendLogin(unlockUser.trim(), unlockPassword);
    setUnlocking(false);
    if (!session) {
      setUnlockError('That did not work. Check the username and the Lock & Key password (not the old dashboard one).');
      return;
    }
    saveAdminToken(session.token, session.expires_at);
    setUnlockPassword('');
    setAuthError('');
    toast.success('Lock & Key unlocked');
    fetchData();
  };

  // Update status (e.g. fulfill / dispatch)
  const handleUpdateStatus = async (planId, newStatus) => {
    try {
      setUpdatingStatus(true);
      const res = await fetch(`${baseUrl}/api/dgrp/admin/plans/${planId}/status`, {
        method: 'PATCH',
        headers: adminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status: newStatus })
      });

      const authMsg = await authErrorFrom(res);
      if (authMsg) {
        setAuthError(authMsg);
        throw new Error(authMsg);
      }

      if (res.ok) {
        toast.success(`Plan marked as ${newStatus}`);
        setIsDetailModalOpen(false);
        fetchData();
      } else {
        // Show the backend's reason, e.g. "Cannot mark this plan dispatched: the plan still has unpaid installments"
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Failed to update status');
      }
    } catch (err) {
      toast.error(err.message || 'Status update failed');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const hasStats = Boolean(stats);
  const collected = Number(stats?.total_collected || 0);
  const pending = Number(stats?.total_pending || 0);
  const collectedPct = collected + pending > 0 ? Math.round((collected / (collected + pending)) * 100) : 0;
  const isFiltered = statusFilter !== 'all' || search.trim() !== '';
  // The installment a pay link is for: the earliest unpaid one of an active plan.
  const nextPending =
    selectedPlan?.financials?.status === 'active'
      ? selectedPlan?.installments?.find((i) => i.status === 'pending') || null
      : null;

  // A number from stats, a shimmer while the first load runs, or a dash when there is no data.
  const statValue = (value, prefix = '') =>
    hasStats ? (
      `${prefix}${fmtPrice(value)}`
    ) : loading ? (
      <span className="inline-block h-7 w-16 rounded-md bg-hairline-soft animate-pulse align-middle" />
    ) : (
      <span className="font-normal text-ink-muted/60">—</span>
    );

  const clearFilters = () => {
    setStatusFilter('all');
    setSearch('');
    setSearchOpen(false);
  };

  return (
    <div className="space-y-6 p-6 md:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="admin-title flex items-center gap-2.5">
            <Coins className="text-primary" size={26} />
            DGRP (Lock &amp; Key) Plans
          </h1>
          <p className="admin-subtitle">
            Manage Double Gold Rate Protection customer enrollments, payment schedules, and pre-closures.
          </p>
        </div>

        <Button
          onClick={() => fetchData({ forceSync: true })}
          disabled={loading}
          variant="outline"
          className="flex items-center gap-2 self-start cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </Button>
      </div>

      {authError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-warn-bg px-4 py-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            {authError === AUTH_MESSAGE ? (
              <Lock size={18} className="mt-0.5 shrink-0 text-warn-fg" />
            ) : (
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warn-fg" />
            )}
            <div className="min-w-0">
              <p className="text-sm text-amber-900">{authError}</p>
              {authError === AUTH_MESSAGE && unlockError && (
                <p className="mt-1 text-xs font-medium text-bad-fg">{unlockError}</p>
              )}
            </div>
          </div>
          {authError === AUTH_MESSAGE && (
            <form onSubmit={handleUnlock} className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
              <Input
                aria-label="Username"
                value={unlockUser}
                onChange={(e) => setUnlockUser(e.target.value)}
                autoComplete="username"
                className="h-9 w-full sm:w-28 text-xs rounded-xl bg-panel border-amber-200"
              />
              <Input
                type="password"
                aria-label="Lock & Key password"
                placeholder="Lock & Key password"
                value={unlockPassword}
                onChange={(e) => {
                  setUnlockPassword(e.target.value);
                  if (unlockError) setUnlockError('');
                }}
                // "new-password" stops the browser filling in the saved old dashboard password,
                // which the backend never accepts.
                autoComplete="new-password"
                className="h-9 w-full sm:w-48 text-xs rounded-xl bg-panel border-amber-200"
              />
              <Button
                type="submit"
                disabled={unlocking || !unlockUser.trim() || !unlockPassword}
                className="h-9 gap-1.5 rounded-xl bg-[#5A413F] text-white hover:bg-[#463231] cursor-pointer"
              >
                {unlocking ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                Unlock
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Plan counts — each card filters the list below */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {[
          { id: 'all', label: 'Total plans', value: stats?.total_plans, hint: 'All customer locks', icon: Layers, tone: 'neutral' },
          { id: 'active', label: 'Active', value: stats?.active_plans, hint: 'Ongoing EMIs', icon: Activity, tone: 'ok' },
          { id: 'defaulter', label: 'Defaulters', value: stats?.defaulter_plans, hint: 'Past 10-day grace', icon: AlertTriangle, tone: 'bad' },
          { id: 'pre_closed', label: 'Pre-closed', value: stats?.preclosed_plans, hint: 'Closed at lowest rate', icon: Lock, tone: 'purple' },
          { id: 'cancelled', label: 'Cancelled', value: stats?.cancelled_plans, hint: 'Cancelled orders', icon: Ban, tone: 'neutral' },
        ].map((card) => {
          const Icon = card.icon;
          const selected = statusFilter === card.id;
          const alarm = card.tone === 'bad' && Number(card.value) > 0;
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setStatusFilter(card.id)}
              className={`text-left rounded-2xl border p-4 shadow-panel transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                selected
                  ? 'border-primary ring-1 ring-primary bg-panel'
                  : alarm
                  ? 'border-red-200 bg-bad-bg/50 hover:bg-bad-bg'
                  : 'border-hairline bg-panel hover:border-ink-muted/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{card.label}</span>
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${TONE_CHIP[card.tone]}`}>
                  <Icon size={16} />
                </span>
              </div>
              <p className={`mt-1 text-2xl font-bold tabular-nums ${alarm ? 'text-bad-fg' : 'text-ink'}`}>
                {statValue(card.value)}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">{card.hint}</p>
            </button>
          );
        })}
      </div>

      {/* Collections summary */}
      <div className="rounded-2xl border border-hairline bg-panel p-5 shadow-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Wallet size={16} className="text-primary" />
            Collections
          </h2>
          {hasStats && collected + pending > 0 && (
            <span className="text-xs text-ink-muted tabular-nums">
              {collectedPct}% collected · {100 - collectedPct}% pending
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-hairline-soft">
          {[
            { label: 'Total locked value', value: stats?.total_locked_value, hint: 'Total jewelry value', dot: null },
            { label: 'Collected', value: stats?.total_collected, hint: 'Advance + EMIs paid', dot: 'bg-emerald-500' },
            { label: 'Pending balance', value: stats?.total_pending, hint: 'Remaining to collect', dot: 'bg-hairline' },
          ].map((m) => (
            <div key={m.label} className="sm:px-5 sm:first:pl-0 sm:last:pr-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {m.dot && <span className={`size-2 rounded-full ${m.dot}`} />}
                {m.label}
              </span>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">{statValue(m.value, '₹')}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{m.hint}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-hairline-soft">
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
            style={{ width: `${hasStats ? collectedPct : 0}%` }}
          />
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-panel p-3 rounded-2xl border border-hairline shadow-panel">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 flex-wrap min-w-0">
          {[
            { id: 'all', label: 'All Plans', count: stats?.total_plans },
            { id: 'active', label: 'Active', count: stats?.active_plans },
            { id: 'defaulter', label: 'Defaulters', count: stats?.defaulter_plans, alarm: true },
            { id: 'completed', label: 'Fully Paid' },
            { id: 'pre_closed', label: 'Pre-Closed', count: stats?.preclosed_plans },
            { id: 'dispatched', label: 'Dispatched' },
            { id: 'delivered', label: 'Delivered' },
            { id: 'cancelled', label: 'Cancelled', count: stats?.cancelled_plans },
          ].map((tab) => {
            const selected = statusFilter === tab.id;
            const showCount = hasStats && tab.count !== undefined && tab.count !== null;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-primary text-primary-foreground'
                    : 'text-ink-soft hover:bg-hairline-soft hover:text-ink'
                }`}
              >
                {tab.label}
                {showCount && (
                  <span
                    className={`min-w-5 rounded-md px-1.5 py-px text-center text-[10px] font-bold tabular-nums ${
                      selected
                        ? 'bg-white/20 text-white'
                        : tab.alarm && Number(tab.count) > 0
                        ? 'bg-bad-bg text-bad-fg'
                        : 'bg-hairline-soft text-ink-muted'
                    }`}
                  >
                    {fmtPrice(tab.count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Expandable Search */}
        <div className="flex items-center shrink-0 ml-auto">
          {searchOpen || search ? (
            <div className="relative w-64 sm:w-72 transition-all duration-200">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" size={16} />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onBlur={() => {
                  if (!search.trim()) setSearchOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearch('');
                    setSearchOpen(false);
                  }
                }}
                placeholder="Search code, customer, mobile, SKU..."
                className="pl-9 pr-8 h-9 text-xs rounded-xl bg-field border-hairline"
              />
              <button
                type="button"
                aria-label="Close search"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSearch('');
                  setSearchOpen(false);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-0.5 rounded-md cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              aria-label="Search plans"
              title="Search plans"
              onClick={() => setSearchOpen(true)}
              className="flex items-center justify-center h-9 w-9 rounded-xl border border-hairline bg-field text-ink-soft hover:text-ink hover:bg-hairline-soft transition-colors cursor-pointer"
            >
              <Search size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Plans Table */}
      <div className="rounded-2xl border border-hairline bg-panel overflow-hidden shadow-panel">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="animate-spin text-primary" size={28} />
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Loading plans…</p>
          </div>
        ) : plans.length === 0 ? (
          <div className="flex flex-col items-center py-16 px-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-hairline-soft text-ink-muted">
              {authError ? <AlertTriangle size={22} /> : isFiltered ? <SearchX size={22} /> : <Coins size={22} />}
            </span>
            <p className="mt-4 text-sm font-semibold text-ink">
              {authError === AUTH_MESSAGE
                ? 'Lock & Key is locked'
                : authError
                ? 'Plans could not be loaded'
                : isFiltered
                ? 'No plans match this view'
                : 'No DGRP plans yet'}
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              {authError === AUTH_MESSAGE
                ? 'Unlock with your Lock & Key password at the top of the page.'
                : authError
                ? 'See the message at the top of the page, then press Refresh.'
                : isFiltered
                ? 'Try another status or search term.'
                : 'Plans appear here once customers enroll in Lock & Key.'}
            </p>
            {!authError && isFiltered && (
              <Button variant="outline" size="sm" onClick={clearFilters} className="mt-4 cursor-pointer">
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  <th className="py-3.5 px-4">Plan Code</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Locked Rate</th>
                  <th className="py-3.5 px-4">Plan Type</th>
                  <th className="py-3.5 px-4">Total Value</th>
                  <th className="py-3.5 px-4">Paid / Pending</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {plans.map((plan) => {
                  const paidCount = plan.installments?.filter((i) => i.status === 'paid')?.length || 0;
                  const totalCount = plan.installments?.length || 1;

                  return (
                    <tr key={plan._id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="py-4 px-4 font-mono font-bold text-zinc-900">
                        {plan.plan_code}
                        {plan.shopify_order_name && (
                          <span className="block text-[11px] font-bold text-amber-800 mt-0.5">
                            Order {plan.shopify_order_name}
                          </span>
                        )}
                        <span className="block text-[10px] font-normal text-zinc-400 mt-0.5">
                          {fmtDate(plan.created_at)}
                        </span>
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-bold text-zinc-900">
                          {plan.customer?.first_name} {plan.customer?.last_name}
                        </div>
                        <div className="text-[11px] text-zinc-500">{plan.customer?.mobile}</div>
                        <div className="text-[10px] text-zinc-400 truncate max-w-[140px]">
                          {plan.customer?.email}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-zinc-50 border border-zinc-100 p-0.5">
                            {plan.product?.image ? (
                              <Image
                                src={plan.product.image}
                                alt={plan.product.title || 'Product'}
                                fill
                                className="object-contain"
                                unoptimized
                              />
                            ) : (
                              <Coins size={16} className="text-zinc-400 m-auto" />
                            )}
                          </div>
                          <div className="min-w-0 max-w-[180px]">
                            <p className="font-bold text-zinc-900 truncate">{plan.product?.title}</p>
                            <p className="text-[10px] text-zinc-400">
                              {plan.product?.metal_purity} · {plan.product?.metal_weight}g
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 font-bold text-zinc-900">
                        ₹{fmtPrice(plan.financials?.locked_gold_rate)}/gm
                      </td>

                      <td className="py-4 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          {plan.financials?.installment_tenure_months === 6
                            ? 'Gold & Diamond (6M)'
                            : 'Plain Gold (3M)'}
                        </span>
                      </td>

                      <td className="py-4 px-4 font-bold text-zinc-900">
                        ₹{fmtPrice(plan.financials?.original_product_price)}
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-bold text-emerald-600">
                          ₹{fmtPrice(plan.financials?.total_paid)}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          Pending: ₹{fmtPrice(plan.financials?.amount_pending)}
                        </div>
                        <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  0,
                                  (((plan.financials?.original_product_price || 0) -
                                    (plan.financials?.amount_pending ?? 0)) /
                                    (plan.financials?.original_product_price || 1)) *
                                    100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <Badge
                            variant={
                              ['completed', 'dispatched', 'delivered'].includes(plan.financials?.status)
                                ? 'ok'
                                : plan.financials?.status === 'pre_closed'
                                ? 'secondary'
                                : plan.financials?.status === 'cancelled'
                                ? 'destructive'
                                : 'warn'
                            }
                            className={`uppercase font-bold text-[10px] ${
                              plan.financials?.status === 'cancelled'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : ''
                            }`}
                          >
                            {plan.financials?.status === 'pre_closed'
                              ? 'Pre-Closed'
                              : plan.financials?.status === 'completed'
                              ? 'Fully Paid'
                              : plan.financials?.status === 'dispatched'
                              ? 'Dispatched'
                              : plan.financials?.status === 'delivered'
                              ? 'Delivered'
                              : plan.financials?.status === 'cancelled'
                              ? 'Cancelled'
                              : `${paidCount}/${totalCount} Paid`}
                          </Badge>
                          {plan.is_defaulter && plan.financials?.status !== 'cancelled' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
                              {Number(plan.default_summary?.overdue_count || 0) > 0
                                ? `Defaulter · ${plan.default_summary.overdue_count} Overdue`
                                : 'Defaulter'}
                            </span>
                          )}
                          {!plan.is_defaulter &&
                            Number(plan.default_summary?.in_grace_count || 0) > 0 &&
                            plan.financials?.status === 'active' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                                {plan.default_summary.in_grace_count} In Grace
                              </span>
                            )}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedPlan(plan);
                            setIsDetailModalOpen(true);
                          }}
                          className="h-8 px-3 text-xs font-bold rounded-lg cursor-pointer"
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Plan Detail Drawer (slides in from the right) */}
      <style>{`@keyframes dgrpDrawerIn { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
      <Dialog open={isDetailModalOpen} onOpenChange={setIsDetailModalOpen}>
        <DialogContent
          aria-describedby={undefined}
          className="top-0 right-0 bottom-0 left-auto h-dvh w-full max-w-full sm:max-w-[680px] translate-x-0 translate-y-0 flex flex-col gap-0 overflow-hidden rounded-none sm:rounded-l-3xl border-0 border-l border-hairline p-0 animate-[dgrpDrawerIn_260ms_cubic-bezier(0.32,0.72,0,1)] motion-reduce:animate-none"
        >
          {/* Header */}
          <div className="shrink-0 border-b border-hairline px-6 py-4 pr-16">
            <DialogTitle className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
              <span className="font-mono tracking-tight">{selectedPlan?.plan_code}</span>
              {selectedPlan?.plan_code && (
                <button
                  type="button"
                  aria-label="Copy plan code"
                  title="Copy plan code"
                  onClick={() => copyText(selectedPlan.plan_code, 'Plan code copied')}
                  className="grid size-7 place-items-center rounded-lg text-ink-muted hover:bg-hairline-soft hover:text-ink cursor-pointer"
                >
                  <Copy size={14} />
                </button>
              )}
              {selectedPlan && (
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${planStatusTone(selectedPlan)}`}>
                  <span className="size-1.5 rounded-full bg-current" />
                  {planStatusLabel(selectedPlan)}
                </span>
              )}
              {selectedPlan?.is_defaulter && selectedPlan?.financials?.status !== 'cancelled' && (
                <span className="rounded-full border border-red-200 bg-bad-bg px-2.5 py-0.5 text-[11px] font-bold text-bad-fg">
                  Defaulter
                </span>
              )}
            </DialogTitle>
            <p className="mt-1 text-xs text-ink-muted">
              Enrolled {fmtDate(selectedPlan?.created_at)}
              {selectedPlan?.shopify_order_name ? ` · Shopify order ${selectedPlan.shopify_order_name}` : ''}
            </p>
          </div>

          {selectedPlan && (
            <>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 py-5 space-y-5 text-xs">
              {/* Product & Rate Overview */}
              <div className="rounded-2xl border border-hairline bg-panel-alt p-4">
                <div className="flex gap-4 items-center min-w-0">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-panel border border-hairline p-1">
                    {selectedPlan.product?.image ? (
                      <Image
                        src={selectedPlan.product.image}
                        alt={selectedPlan.product.title || 'Product'}
                        fill
                        className="object-contain"
                        unoptimized
                      />
                    ) : (
                      <Coins size={24} className="text-ink-muted m-auto" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-sm text-ink">{selectedPlan.product?.title}</h4>
                    <p className="text-ink-soft">
                      SKU: {selectedPlan.product?.sku || 'N/A'} · {selectedPlan.product?.metal_purity}{' '}
                      {selectedPlan.product?.metal_color}
                      {selectedPlan.product?.metal_weight ? ` · ${selectedPlan.product.metal_weight}g` : ''}
                    </p>
                    <p className="text-primary font-bold mt-0.5">
                      Locked Gold Rate: ₹{fmtPrice(selectedPlan.financials?.locked_gold_rate)}/gm
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-hairline pt-4">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Total Value</span>
                    <span className="text-sm font-bold tabular-nums text-ink">₹{fmtPrice(selectedPlan.financials?.original_product_price)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Paid</span>
                    <span className="text-sm font-bold tabular-nums text-emerald-700">₹{fmtPrice(selectedPlan.financials?.total_paid)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Pending</span>
                    <span className="text-sm font-bold tabular-nums text-amber-700">₹{fmtPrice(selectedPlan.financials?.amount_pending)}</span>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-hairline-soft">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          (((selectedPlan.financials?.original_product_price || 0) -
                            (selectedPlan.financials?.amount_pending ?? 0)) /
                            (selectedPlan.financials?.original_product_price || 1)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Customer & Shipping Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                      Customer Details
                    </span>
                    {selectedPlan.shipping_address?.is_company && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
                        Company Purchase
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-bold text-sm text-zinc-900">
                      {[selectedPlan.customer?.first_name, selectedPlan.customer?.last_name].filter(Boolean).join(' ') ||
                        [selectedPlan.shipping_address?.first_name, selectedPlan.shipping_address?.last_name].filter(Boolean).join(' ') ||
                        'N/A'}
                    </p>
                    <div className="grid grid-cols-[72px_1fr] gap-y-1 text-zinc-600">
                      <span className="text-zinc-400">Mobile:</span>
                      <span className="font-medium text-zinc-800">
                        {selectedPlan.customer?.mobile || selectedPlan.shipping_address?.mobile || 'N/A'}
                      </span>
                      <span className="text-zinc-400">Email:</span>
                      <span className="font-medium text-zinc-800 break-all">
                        {selectedPlan.customer?.email || selectedPlan.shipping_address?.email || 'N/A'}
                      </span>
                      <span className="text-zinc-400">Enrolled:</span>
                      <span className="font-medium text-zinc-800">{fmtDate(selectedPlan.created_at)}</span>
                      {selectedPlan.customer?.user_id && (
                        <>
                          <span className="text-zinc-400">Customer ID:</span>
                          <span className="font-mono text-[11px] text-zinc-700 break-all">
                            {String(selectedPlan.customer.user_id).split('/').pop()}
                          </span>
                        </>
                      )}
                      {selectedPlan.shipping_address?.company && (
                        <>
                          <span className="text-zinc-400">Company:</span>
                          <span className="font-medium text-zinc-800">{selectedPlan.shipping_address.company}</span>
                        </>
                      )}
                      {selectedPlan.shipping_address?.gstin && (
                        <>
                          <span className="text-zinc-400">GSTIN:</span>
                          <span className="font-mono text-[11px] text-zinc-800">{selectedPlan.shipping_address.gstin}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                      Shipping / Delivery Details
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                      {selectedPlan.shipping_address?.delivery_method || 'delivery'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(selectedPlan.shipping_address?.first_name || selectedPlan.shipping_address?.last_name) && (
                      <p className="font-bold text-zinc-900">
                        {[selectedPlan.shipping_address?.first_name, selectedPlan.shipping_address?.last_name]
                          .filter(Boolean)
                          .join(' ')}
                      </p>
                    )}
                    <p className="text-zinc-700 leading-relaxed">
                      {selectedPlan.shipping_address?.address_line || 'N/A'}
                      {selectedPlan.shipping_address?.landmark
                        ? `, ${selectedPlan.shipping_address.landmark}`
                        : ''}
                      <br />
                      {[selectedPlan.shipping_address?.city, selectedPlan.shipping_address?.state]
                        .filter(Boolean)
                        .join(', ')}
                      {selectedPlan.shipping_address?.pincode ? ` - ${selectedPlan.shipping_address.pincode}` : ''}
                      {selectedPlan.shipping_address?.country ? `, ${selectedPlan.shipping_address.country}` : ''}
                    </p>
                    {(selectedPlan.shipping_address?.mobile || selectedPlan.shipping_address?.email) && (
                      <div className="pt-1 border-t border-zinc-100 text-[11px] text-zinc-500 space-y-0.5">
                        {selectedPlan.shipping_address?.mobile && (
                          <p>Contact: <span className="text-zinc-800 font-medium">{selectedPlan.shipping_address.mobile}</span></p>
                        )}
                        {selectedPlan.shipping_address?.email && (
                          <p className="break-all">Email: <span className="text-zinc-800 font-medium">{selectedPlan.shipping_address.email}</span></p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Defaulter / Overdue CRO Follow-up Summary */}
              {selectedPlan.is_defaulter && selectedPlan.financials?.status !== 'cancelled' && (
                <div className="rounded-2xl bg-red-50 p-4 border border-red-200 space-y-1 text-red-900">
                  <span className="font-bold uppercase tracking-wider text-[10px] text-red-700">
                    Defaulter Status · CRO Follow-up
                  </span>
                  <p>
                    Overdue installments: <strong>{selectedPlan.default_summary?.overdue_count ?? 0}</strong>
                    {' · '}Past 10-day grace: <strong>{selectedPlan.default_summary?.pending_past_grace_count ?? 0}</strong>
                    {' · '}Total defaulted installments: <strong>{selectedPlan.default_summary?.defaulted_installment_count ?? 0}</strong>
                  </p>
                  <p className="text-[11px] text-red-700">
                    Lower-rate benefit does not apply. Remaining installments and pre-closure charge the higher of locked rate or current gold rate on payment day. Plan remains active unless cancelled manually.
                  </p>
                </div>
              )}

              {/* Pre-closure Info if closed early */}
              {selectedPlan.pre_closure?.is_preclosed && (
                <div className="rounded-2xl bg-purple-50 p-4 border border-purple-200 space-y-1 text-purple-900">
                  <span className="font-bold uppercase tracking-wider text-[10px]">
                    Pre-Closure Record
                  </span>
                  <p>
                    Pre-closed on <strong>{fmtDate(selectedPlan.pre_closure.preclosed_at)}</strong> at
                    closing rate of{' '}
                    <strong>₹{fmtPrice(selectedPlan.pre_closure.closing_gold_rate)}/gm</strong>.
                  </p>
                  <p>
                    Total Gold Savings Granted:{' '}
                    <strong className="text-emerald-700">
                      ₹{fmtPrice(selectedPlan.pre_closure.gold_savings_applied)}
                    </strong>
                  </p>
                  {Number(selectedPlan.pre_closure.default_rate_surcharge || 0) > 0 && (
                    <p className="text-red-700">
                      Defaulter Rate Surcharge Applied:{' '}
                      <strong>+₹{fmtPrice(selectedPlan.pre_closure.default_rate_surcharge)}</strong>
                      {selectedPlan.pre_closure.applied_gold_rate
                        ? ` (@ ₹${fmtPrice(selectedPlan.pre_closure.applied_gold_rate)}/gm)`
                        : ''}
                    </p>
                  )}
                  <p className="text-[10px] text-purple-700 font-mono">
                    Payment ID: {selectedPlan.pre_closure.razorpay_payment_id || 'N/A'}
                  </p>
                </div>
              )}

              {/* Installments Ledger */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-ink uppercase tracking-wider">
                    Payment History &amp; Installments Ledger
                  </span>
                  {nextPending && (
                    <a
                      href={planPayUrl(selectedPlan)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      Open on website <ExternalLink size={12} />
                    </a>
                  )}
                </div>

                <div className="rounded-2xl border border-hairline overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-zinc-50 text-[10px] font-bold text-zinc-400 uppercase border-b border-zinc-100">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3">Due Date</th>
                        <th className="py-2.5 px-3">Amount</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Payment Ref</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-50">
                      {selectedPlan.installments?.map((ins) => (
                        <tr key={ins.installment_number}>
                          <td className="py-2.5 px-3 text-zinc-400">{ins.installment_number}</td>
                          <td className="py-2.5 px-3 font-bold text-zinc-900">{ins.label}</td>
                          <td className="py-2.5 px-3 text-zinc-600">{fmtDate(ins.due_date)}</td>
                          <td className="py-2.5 px-3 font-bold text-zinc-900">
                            <div>₹{fmtPrice(ins.status === 'paid' && ins.paid_amount ? ins.paid_amount : ins.amount)}</div>
                            {Number(ins.default_rate_surcharge || 0) > 0 && (
                              <div className="text-[10px] font-medium text-red-600">
                                +₹{fmtPrice(ins.default_rate_surcharge)} surcharge
                                {ins.applied_gold_rate ? ` @ ₹${fmtPrice(ins.applied_gold_rate)}/gm` : ''}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${
                                  ins.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : ins.status === 'pre_closed'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : ins.status === 'cancelled'
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                <span
                                  className={`size-1.5 rounded-full shrink-0 ${
                                    ins.status === 'paid'
                                      ? 'bg-emerald-500'
                                      : ins.status === 'pre_closed'
                                      ? 'bg-purple-500'
                                      : ins.status === 'cancelled'
                                      ? 'bg-red-500'
                                      : 'bg-amber-500'
                                  }`}
                                />
                                {ins.status === 'pre_closed' ? 'Pre-Closed' : ins.status}
                              </span>
                              {ins.is_defaulter && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase bg-red-50 text-red-700 border border-red-200">
                                  Defaulter
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {ins.razorpay_payment_id ? (
                              <span className="block font-mono text-[10px] text-ink-muted truncate max-w-[140px]">
                                {ins.razorpay_payment_id}
                              </span>
                            ) : nextPending && ins.installment_number === nextPending.installment_number ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => copyText(planPayUrl(selectedPlan), 'Payment link copied')}
                                  title={planPayUrl(selectedPlan)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-hairline bg-panel px-2 py-1 text-[11px] font-semibold text-ink-soft hover:bg-hairline-soft hover:text-ink cursor-pointer"
                                >
                                  <Link2 size={12} /> Copy link
                                </button>
                              </div>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cancellation Notice if cancelled */}
              {(selectedPlan.financials?.status === 'cancelled' || selectedPlan.cancellation?.is_cancelled) && (
                <div className="rounded-2xl bg-red-50 p-4 border border-red-200 space-y-1 text-red-900">
                  <span className="font-bold uppercase tracking-wider text-[10px] text-red-700 flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-red-600" />
                    Cancellation Notice
                  </span>
                  <p>
                    This DGRP plan was cancelled on{' '}
                    <strong>{fmtDate(selectedPlan.cancellation?.cancelled_at || selectedPlan.updated_at)}</strong>.
                  </p>
                  {selectedPlan.cancellation?.cancel_reason && (
                    <p className="text-red-700">
                      Reason: <strong>{selectedPlan.cancellation.cancel_reason}</strong>
                    </p>
                  )}
                  {typeof selectedPlan.cancellation?.cancellation_fee === 'number' && (
                    <p className="text-red-800">
                      {selectedPlan.cancellation.within_48h
                        ? `Within 48h (Free Cancellation — ₹0 fee) · Refundable Amount: ₹${fmtPrice(selectedPlan.cancellation.refund_amount)}`
                        : `After 48h (10% Fee: ₹${fmtPrice(selectedPlan.cancellation.cancellation_fee)}) · Refundable Amount: ₹${fmtPrice(selectedPlan.cancellation.refund_amount)}`}
                    </p>
                  )}
                  {selectedPlan.shopify_order_name && (
                    <p className="text-[11px] text-zinc-600">
                      Associated Shopify Order: <strong>{selectedPlan.shopify_order_name}</strong>
                    </p>
                  )}
                </div>
              )}

            </div>

              {/* Status Action Controls (fixed footer) */}
              <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-hairline bg-panel px-6 py-4 text-xs">
                <span className="font-bold text-ink-soft">Order &amp; Fulfillment</span>
                <div className="flex flex-wrap gap-2">
                  {selectedPlan.financials?.status !== 'cancelled' ? (
                    <>
                      {/* Order: fully paid -> dispatched -> delivered (the backend enforces the same) */}
                      {['completed', 'pre_closed'].includes(selectedPlan.financials?.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingStatus}
                          onClick={() => handleUpdateStatus(selectedPlan._id, 'dispatched')}
                          className="text-xs font-bold cursor-pointer"
                        >
                          Mark Dispatched
                        </Button>
                      )}
                      {selectedPlan.financials?.status === 'dispatched' && (
                        <Button
                          size="sm"
                          disabled={updatingStatus}
                          onClick={() => handleUpdateStatus(selectedPlan._id, 'delivered')}
                          className="text-xs font-bold bg-[#5A413F] text-white hover:bg-[#463231] cursor-pointer"
                        >
                          Mark Delivered
                        </Button>
                      )}
                      {selectedPlan.financials?.status === 'active' && (
                        <span className="text-xs text-zinc-500 self-center">Dispatch is available once the plan is fully paid.</span>
                      )}
                      {['active', 'completed', 'pre_closed'].includes(selectedPlan.financials?.status) && (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={updatingStatus}
                        onClick={() => {
                          const prev = selectedPlan.cancellation_preview;
                          const feeNote = prev
                            ? prev.within_48h
                              ? `\n\nWithin 48h of booking: Free cancellation (₹0 fee). Refundable amount: ₹${fmtPrice(prev.refund_amount)}.`
                              : `\n\nPast 48h of booking: 10% cancellation fee (₹${fmtPrice(prev.cancellation_fee)}). Refundable amount: ₹${fmtPrice(prev.refund_amount)}.`
                            : '';
                          if (confirm(`Are you sure you want to mark this DGRP plan as CANCELLED?${feeNote}`)) {
                            handleUpdateStatus(selectedPlan._id, 'cancelled');
                          }
                        }}
                        className="text-xs font-bold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                      >
                        Cancel Plan
                      </Button>
                      )}
                    </>
                  ) : (
                    <Badge variant="destructive" className="bg-red-50 text-red-700 border border-red-200 uppercase font-bold text-xs py-1.5 px-3">
                      Plan Cancelled
                    </Badge>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
