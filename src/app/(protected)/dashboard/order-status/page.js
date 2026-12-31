'use client';

import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Lock, RefreshCw, Search, Truck } from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { BACKEND_URL, adminAuthHeaders, backendLogin, saveAdminToken } from '../../../../lib/adminSession';

const TABS = [
  { id: 'dispatch', label: 'Dispatch' },
  { id: 'ofd', label: 'Out For Delivery' },
  { id: 'delivered', label: 'Delivered' },
];

const RESULTS = {
  match: { label: 'Match', variant: 'success' },
  in_progress: { label: 'In progress', variant: 'secondary' },
  mismatch: { label: 'Mismatch', variant: 'destructive' },
  needs_update: { label: 'Needs update', variant: 'warning' },
  not_checked: { label: 'Not checked', variant: 'outline' },
};

const ROW_TINT = { mismatch: 'bg-bad-bg/50', needs_update: 'bg-warn-bg/50' };
const REASON_COLOR = { mismatch: 'text-bad-fg', needs_update: 'text-warn-fg' };

const PAGE_SIZE = 25;
const SHOPIFY_ORDER_URL = 'https://admin.shopify.com/store/luciraonline/orders/';

const fmt = (value, options) => (value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...options }) : '—');
const fmtDate = (value) => fmt(value, { day: '2-digit', month: 'short', year: 'numeric' });
const fmtDateTime = (value) => fmt(value, { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function OrderStatusPage() {
  const [tab, setTab] = useState('dispatch');
  const [result, setResult] = useState('');
  const [days, setDays] = useState('90');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  // Each change of view, Refresh or unlock is a new request; loading lasts until that request has settled.
  const [reload, setReload] = useState({ count: 0, force: false });
  const [settled, setSettled] = useState('');
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [syncing, setSyncing] = useState(''); // id of the row being synced

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const query = new URLSearchParams({
    tab,
    days,
    page: String(page),
    limit: String(PAGE_SIZE),
    ...(result ? { result } : {}),
    ...(search ? { search } : {}),
  }).toString();
  const request = `${reload.count}?${query}`;
  const loading = settled !== request;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const url = `${BACKEND_URL}/api/order-status/admin?${query}${reload.force ? '&force=1' : ''}`;
    fetch(url, { headers: adminAuthHeaders(), signal })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (signal.aborted) return;
        setLocked(res.status === 401);
        setData(res.ok ? body : null);
        if (res.ok) setError('');
        else if (res.status === 401) setError('Enter your dashboard password to view order statuses. It stays unlocked for 12 hours.');
        else if (res.status === 404) setError('The backend does not have Order Status yet. Deploy the backend first.');
        else setError(body.error || 'Could not load order statuses. Please try again.');
      })
      .catch(() => {
        if (signal.aborted) return;
        setLocked(false);
        setData(null);
        setError('Could not reach the backend. Check that it is running and try again.');
      })
      .finally(() => {
        if (!signal.aborted) setSettled(`${reload.count}?${query}`);
      });
    return () => controller.abort();
  }, [query, reload]);

  const rows = data?.rows || [];

  const syncToShopify = async (row) => {
    const items = row.sync.items.length ? `\n\nThese open items will be marked fulfilled:\n- ${row.sync.items.join('\n- ')}` : '';
    const noAwb = row.sync.items.length && !row.sync.awb ? '\n\nThe delivered AWB is not known, so no tracking number will be added.' : '';
    if (!confirm(`Mark order #${row.orderNumber} as Fulfilled and Delivered in Shopify?${items}${noAwb}`)) return;
    setSyncing(row.id);
    try {
      const res = await fetch(`${BACKEND_URL}/api/order-status/admin/sync`, {
        method: 'POST',
        headers: { ...adminAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, days }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) toast.success(`#${row.orderNumber} is now Fulfilled and Delivered in Shopify`);
      else if (res.status === 401) toast.error('Your session has ended. Enter your dashboard password and try again.');
      else toast.error(body.error || 'Could not sync to Shopify. Please try again.');
    } catch {
      toast.error('Could not reach the backend. Refresh to see whether the order was synced.');
    }
    setSyncing('');
    setReload((r) => ({ count: r.count + 1, force: false }));
  };

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="admin-title flex items-center gap-2.5">
            <Truck className="text-primary" size={26} />
            Order Status
          </h1>
          <p className="admin-subtitle">
            Compares the courier, Shopify and what customers see on the website and app.
            {data && ` Last checked ${fmtDateTime(data.checkedAt)}.`}
          </p>
        </div>
        <Button variant="outline" onClick={() => setReload({ count: reload.count + 1, force: true })} disabled={loading} className="self-start rounded-lg cursor-pointer">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 bg-warn-bg px-4 py-3">
          <p className="flex items-start gap-3 text-sm text-warn-fg">
            {locked ? <Lock size={18} className="shrink-0" /> : <AlertTriangle size={18} className="shrink-0" />}
            {error}
          </p>
          {locked && <UnlockForm onUnlocked={() => setReload({ count: reload.count + 1, force: false })} />}
        </div>
      )}

      {data?.unreachable?.length > 0 && (
        <p role="status" className="rounded-lg border border-amber-200 bg-warn-bg px-4 py-3 text-sm text-warn-fg">
          Could not reach {data.unreachable.join(' and ')}. The orders affected show as not checked. Refresh in a minute to try again.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-panel p-3 shadow-panel">
        <div className="flex flex-wrap items-center gap-1">
          {TABS.map(({ id, label }) => {
            const selected = tab === id;
            const count = data?.counts?.[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => { setTab(id); setPage(1); }}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selected ? 'bg-primary text-primary-foreground' : 'text-ink-soft hover:bg-hairline-soft hover:text-ink'
                }`}
              >
                {label}
                {count && (
                  <span className={`rounded-md px-1.5 py-px text-[10px] font-bold tabular-nums ${selected ? 'bg-white/20 text-white' : 'bg-hairline-soft text-ink-muted'}`}>
                    {count.total}
                  </span>
                )}
                {count?.needsUpdate > 0 && (
                  <span title="Needs update" className="rounded-md bg-warn-bg px-1.5 py-px text-[10px] font-bold tabular-nums text-warn-fg">
                    {count.needsUpdate}<span className="sr-only"> need an update</span>
                  </span>
                )}
                {count?.mismatch > 0 && (
                  <span title="Mismatches" className="rounded-md bg-bad-bg px-1.5 py-px text-[10px] font-bold tabular-nums text-bad-fg">
                    {count.mismatch}<span className="sr-only"> mismatches</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Result"
            value={result}
            onChange={(e) => { setResult(e.target.value); setPage(1); }}
            className="h-9 rounded-lg border border-hairline bg-field px-2.5 text-xs font-semibold text-ink"
          >
            <option value="">All results</option>
            <option value="mismatch">Mismatches only</option>
            <option value="needs_update">Needs update only</option>
            <option value="in_progress">In progress only</option>
            <option value="match">Matches only</option>
            <option value="not_checked">Not checked only</option>
          </select>
          <select
            aria-label="Orders placed in"
            value={days}
            onChange={(e) => { setDays(e.target.value); setPage(1); }}
            className="h-9 rounded-lg border border-hairline bg-field px-2.5 text-xs font-semibold text-ink"
          >
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="180">Last 180 days</option>
          </select>
          <div className="relative w-56">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <Input
              aria-label="Search order number or AWB"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Order number or AWB"
              className="h-9 rounded-lg border-hairline bg-field pl-9 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline bg-panel shadow-panel">
        {loading && !data ? (
          <div className="flex flex-col items-center gap-3 py-20">
            <Loader2 className="animate-spin text-primary" size={28} />
            <p className="text-xs text-ink-muted">Checking Shopify and the courier. The first check can take up to a minute.</p>
          </div>
        ) : rows.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-ink-muted">
            {error ? 'Nothing to show yet.' : result ? 'No orders with this result here.' : search ? 'No orders match this search in this tab.' : 'No orders in this tab.'}
          </p>
        ) : (
          <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-hairline bg-panel-alt text-ink-muted">
                  {['Order', 'Result', 'Courier says', 'Shopify says', 'Website and app show', 'Courier and AWB', 'Last update'].map((heading) => (
                    <th key={heading} className="whitespace-nowrap px-4 py-3 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {rows.map((row) => (
                  <tr key={row.id} className={`align-top text-ink ${ROW_TINT[row.result] || 'hover:bg-row-hover'}`}>
                    <td className="whitespace-nowrap px-4 py-3">
                      <a href={`${SHOPIFY_ORDER_URL}${row.shopifyId}`} target="_blank" rel="noopener noreferrer" className="font-bold text-primary hover:underline">
                        #{row.orderNumber}
                      </a>
                      <span className="block text-ink-soft">{fmtDate(row.createdAt)}</span>
                      {row.lockAndKey && <span className="block text-ink-soft">Lock &amp; Key</span>}
                    </td>
                    <td className="min-w-56 px-4 py-3">
                      <Badge variant={RESULTS[row.result].variant}>{RESULTS[row.result].label}</Badge>
                      {row.reason && <p className={`mt-1 ${REASON_COLOR[row.result] || 'text-ink-soft'}`}>{row.reason}</p>}
                      {row.sync && (
                        <Button variant="outline" size="sm" onClick={() => syncToShopify(row)} disabled={loading || Boolean(syncing)} className="mt-2 rounded-lg cursor-pointer">
                          <RefreshCw size={14} className={syncing === row.id ? 'animate-spin' : ''} />
                          {syncing === row.id ? 'Syncing' : 'Sync to Shopify'}
                        </Button>
                      )}
                    </td>
                    <Source source={row.courier} />
                    <Source source={row.shopify} />
                    <Source source={row.website} />
                    <td className="px-4 py-3">
                      {row.courierName || '—'}
                      <span className="block font-mono text-ink-soft">{row.awb || 'No AWB saved'}</span>
                      {row.awbReplaced && <span className="block text-ink-soft">Old AWB, not picked up. Sent again with a new one.</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{fmtDateTime(row.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.pages > 1 && (
          <div className="flex items-center justify-between border-t border-hairline-soft px-4 py-3 text-xs text-ink-soft">
            <span>{data.total} orders, page {data.page} of {data.pages}</span>
            <div className="flex gap-1.5">
              <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={loading || data.page <= 1} onClick={() => setPage(data.page - 1)}>
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={loading || data.page >= data.pages} onClick={() => setPage(data.page + 1)}>
                <ChevronRight />
              </Button>
            </div>
          </div>
        )}
      </div>

      {data && (
        <details className="rounded-lg border border-hairline bg-panel px-4 py-3 text-xs text-ink-soft">
          <summary className="cursor-pointer font-semibold text-ink">How orders are checked</summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>Dispatch also holds orders in transit, failed deliveries and parcels coming back.</li>
            <li>Sync to Shopify appears when the courier has delivered every parcel of an order and Shopify is behind. It marks all open items fulfilled and the order delivered.</li>
            {data.rules.map((rule) => <li key={rule}>{rule}</li>)}
            <li>{data.storeSales} store sales with no AWB are left out, because they were handed over at the counter.</li>
          </ul>
        </details>
      )}
    </div>
  );
}

function Source({ source }) {
  return (
    <td className="whitespace-nowrap px-4 py-3">
      {source ? (
        <>
          <span className="font-semibold">{source.label}</span>
          <span className="block text-ink-soft">{fmtDateTime(source.at)}</span>
          {source.orderPage && <span className="block text-ink-soft">Order page: {source.orderPage}</span>}
          {source.open?.length > 0 && <span className="block text-ink-soft">Still open: {source.open.join(', ')}</span>}
        </>
      ) : (
        <span className="text-ink-muted">—</span>
      )}
    </td>
  );
}

// The Growth / CRO sign-in can be browser-only, with no backend token, so it is asked for here (as on Lock & Key).
function UnlockForm({ onUnlocked }) {
  const [username, setUsername] = useState(() => (localStorage.getItem('lucira_admin_role') === 'cro' ? 'cro' : 'admin'));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const session = await backendLogin(username.trim(), password);
    setBusy(false);
    setFailed(!session);
    if (!session) return;
    saveAdminToken(session.token, session.expires_at);
    onUnlocked();
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 shrink-0">
      <Input aria-label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="h-9 w-28 rounded-lg bg-panel text-xs" />
      <Input type="password" aria-label="Password" placeholder="Password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-9 w-44 rounded-lg bg-panel text-xs" />
      <Button type="submit" disabled={busy || !username.trim() || !password} className="rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer">
        {busy && <Loader2 className="animate-spin" />}
        Unlock
      </Button>
      {failed && <p role="alert" className="w-full text-xs text-bad-fg">Wrong username or password.</p>}
    </form>
  );
}
