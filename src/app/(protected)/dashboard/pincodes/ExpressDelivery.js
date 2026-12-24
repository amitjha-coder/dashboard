'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FileDown, Loader2, Pencil, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../../components/ui/dialog';
import { BACKEND_URL, adminAuthHeaders } from '../../../../lib/adminSession';

const ADMIN_URL = `${BACKEND_URL}/api/express-delivery/admin`;

const STATUS = {
  ready: { label: 'Store in range', className: 'bg-ok-bg text-ok-fg' },
  out_of_range: { label: 'No store in range', className: 'bg-warn-bg text-warn-fg' },
  no_location: { label: 'No map location', className: 'bg-warn-bg text-warn-fg' },
  off: { label: 'Off', className: 'bg-field text-ink-soft' },
};

const inputClass = 'w-full rounded-[8px] border border-hairline bg-panel px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-ink-muted';
const labelClass = 'mb-1.5 block text-xs font-semibold text-ink-soft';
const primaryButton = 'inline-flex items-center justify-center gap-2 rounded-[8px] bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-50';
const plainButton = 'inline-flex items-center justify-center gap-2 rounded-[8px] border border-hairline bg-panel px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-row-hover disabled:opacity-50';
const checkboxClass = 'h-4 w-4 shrink-0 accent-zinc-900';

const rupees = (value) => (Number(value) > 0 ? `₹${Number(value).toLocaleString('en-IN')}` : 'No limit');
const dateTime = (value) => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

async function call(path, { json, headers, ...options } = {}) {
  let res;
  try {
    res = await fetch(`${ADMIN_URL}${path}`, {
      ...options,
      ...(json ? { body: JSON.stringify(json) } : {}),
      headers: adminAuthHeaders({ ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers }),
    });
  } catch {
    throw new Error('Could not reach the backend. Check that it is running and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  // The dashboard's own sign-in supplies the token, so there is no separate login here.
  if (res.status === 401) throw new Error('Your dashboard sign-in has expired. Sign out, then sign in again.');
  throw new Error(
    res.status === 404 && !data.error?.startsWith('Pincode')
      ? 'The backend does not have 6-hour delivery yet. Deploy the backend first.'
      : data.error || data.message || 'Something went wrong. Please try again.'
  );
}

function Settings({ data, onSaved }) {
  const [form, setForm] = useState(data.settings);
  const [saving, setSaving] = useState(false);
  const setStore = (code, change) => setForm({ ...form, stores: { ...form.stores, [code]: { ...form.stores[code], ...change } } });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { settings } = await call('/settings', { method: 'PUT', json: form });
      setForm(settings);
      toast.success(settings.enabled ? 'Saved. 6-hour delivery is on: the website follows within a minute.' : 'Saved. 6-hour delivery is off on the website.');
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className='space-y-6 rounded-[8px] border border-hairline-soft bg-panel p-6'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
        <div>
          <h2 className='text-lg font-bold text-ink'>Website settings</h2>
          <p className='mt-1 max-w-2xl text-sm text-ink-soft'>
            The product page shows 6-hour delivery when the shopper&apos;s pincode is in this list and a store within the radius has the piece in stock.
          </p>
        </div>
        <label className='flex shrink-0 items-center gap-2 text-sm font-bold text-ink'>
          <input type='checkbox' className={checkboxClass} checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
          Show on website
        </label>
      </div>

      <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
        <label>
          <span className={labelClass}>Radius from store (km)</span>
          <input type='number' min='1' max='200' step='any' required value={form.radiusKm} onChange={(e) => setForm({ ...form, radiusKm: e.target.value })} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>Orders from</span>
          <input type='time' required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className={inputClass} />
        </label>
        <label>
          <span className={labelClass}>Orders until</span>
          <input type='time' required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className={inputClass} />
        </label>
        <label className='flex items-center gap-2 self-end pb-2.5 text-sm font-medium text-ink'>
          <input type='checkbox' className={checkboxClass} checked={!form.excludeSundays} onChange={(e) => setForm({ ...form, excludeSundays: !e.target.checked })} />
          Deliver on Sundays
        </label>
      </div>

      <div>
        <h3 className='text-sm font-semibold text-ink'>Stores that send 6-hour orders</h3>
        <p className='mt-0.5 text-xs text-ink-soft'>Leave a store&apos;s radius empty to use the one above.</p>
        {data.storesUnavailable ? (
          <p className='mt-3 text-sm text-warn-fg'>The store list could not be loaded, so the coverage below is incomplete. Reload to try again.</p>
        ) : (
          <ul className='mt-2 grid gap-x-10 md:grid-cols-2'>
            {data.stores.map((store) => {
              const own = form.stores[store.code] || {};
              return (
                <li key={store.code} className='flex min-w-0 items-center gap-3 border-b border-hairline-soft py-2'>
                  <label className='flex min-w-0 flex-1 items-center gap-2 text-sm text-ink'>
                    <input type='checkbox' className={checkboxClass} checked={own.enabled !== false} onChange={(e) => setStore(store.code, { enabled: e.target.checked })} />
                    <span className='min-w-0 truncate'>
                      {store.name} <span className='text-ink-soft'>{store.city}</span>
                    </span>
                  </label>
                  <div className='w-24 shrink-0'>
                    <input
                      type='number'
                      min='1'
                      max='200'
                      step='any'
                      aria-label={`Radius for ${store.name} in km`}
                      placeholder={`${form.radiusKm} km`}
                      value={own.radiusKm ?? ''}
                      onChange={(e) => setStore(store.code, { radiusKm: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <button type='submit' disabled={saving} className={primaryButton}>
        {saving && <Loader2 size={16} className='animate-spin' />} Save settings
      </button>
    </form>
  );
}

function ImportDialog({ file, onClose, onImported }) {
  const [mode, setMode] = useState('replace');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  const send = useCallback(
    (confirm) => {
      const body = new FormData();
      body.append('file', file);
      return call(`/import?mode=${mode}${confirm ? '&confirm=1' : ''}`, { method: 'POST', body });
    },
    [file, mode]
  );

  useEffect(() => {
    let active = true;
    send(false)
      .then((d) => active && setPreview(d.preview))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [send]);

  const confirmImport = async () => {
    setImporting(true);
    setError('');
    try {
      const { imported } = await send(true);
      toast.success(`Imported ${imported.rows} pincodes: ${imported.added} new, ${imported.changed} changed, ${imported.switchedOff} switched off.`);
      onImported();
    } catch (err) {
      setError(err.message);
      setImporting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !importing && onClose()}>
      <DialogContent className='max-h-[90dvh] overflow-y-auto bg-panel p-6 sm:max-w-lg'>
        <DialogTitle className='text-lg font-bold text-ink'>Check before importing</DialogTitle>
        <DialogDescription className='break-all text-sm text-ink-soft'>{file.name}</DialogDescription>

        {preview && (
          <>
            <fieldset className='space-y-2'>
              <legend className='sr-only'>Import type</legend>
              {[
                ['replace', 'This file is the full list', 'Pincodes that are not in it are switched off, not deleted.'],
                ['update', 'Only add and update', 'Pincodes that are not in the file stay as they are.'],
              ].map(([value, title, help]) => (
                <label key={value} className='flex items-start gap-3 rounded-[8px] border border-hairline p-3 text-sm'>
                  <input type='radio' name='express-import-mode' className='mt-0.5 h-4 w-4 accent-zinc-900' checked={mode === value} disabled={importing} onChange={() => setMode(value)} />
                  <span>
                    <span className='font-semibold text-ink'>{title}</span>
                    <span className='block text-ink-soft'>{help}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <dl className='grid grid-cols-2 gap-x-6 text-sm'>
              {[
                ['New', preview.added],
                ['Changed', preview.changed],
                ['Same as now', preview.unchanged],
                ['Switched off', preview.switchedOff],
              ].map(([name, value]) => (
                <div key={name} className='flex justify-between border-b border-hairline-soft py-2'>
                  <dt className='text-ink-soft'>{name}</dt>
                  <dd className='font-bold tabular-nums text-ink'>{value}</dd>
                </div>
              ))}
            </dl>
            {preview.skipped > 0 && (
              <div className='rounded-[8px] bg-warn-bg p-3 text-sm text-warn-fg'>
                <p className='font-bold'>{preview.skipped} rows will be skipped</p>
                <ul className='mt-1 max-h-32 overflow-y-auto'>
                  {preview.problems.map((p) => (
                    <li key={p.row}>
                      Row {p.row}
                      {p.pincode ? ` (${p.pincode})` : ''}: {p.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        {!preview && !error && (
          <p className='flex items-center gap-2 py-6 text-sm text-ink-soft'>
            <Loader2 size={16} className='animate-spin' /> Reading the file
          </p>
        )}
        {error && <p className='text-sm font-medium text-bad-fg'>{error}</p>}

        <div className='flex justify-end gap-2'>
          <button type='button' onClick={onClose} disabled={importing} className={plainButton}>
            Cancel
          </button>
          {preview && (
            <button type='button' onClick={confirmImport} disabled={importing} className={primaryButton}>
              {importing && <Loader2 size={16} className='animate-spin' />} Import {preview.rows} pincodes
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditDialog({ row, onClose, onSaved }) {
  const [form, setForm] = useState({ active: row.active, valueCapex: row.valueCapex ?? 0, latitude: row.latitude ?? '', longitude: row.longitude ?? '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const { latitude, longitude, ...rest } = form;
    const hasLocation = latitude !== '' || longitude !== '';
    try {
      await call('/pincodes', { method: 'PATCH', json: { pincode: row.pincode, ...rest, ...(hasLocation ? { latitude, longitude } : {}) } });
      toast.success(`${row.pincode} saved`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='bg-panel p-6 sm:max-w-md'>
        <form onSubmit={save}>
          <DialogTitle className='text-lg font-bold text-ink'>Pincode {row.pincode}</DialogTitle>
          <DialogDescription className='mt-1 text-sm text-ink-soft'>The map location decides which stores are in range.</DialogDescription>
          <div className='grid grid-cols-2 gap-4 py-5'>
            {[
              ['latitude', 'Latitude', ''],
              ['longitude', 'Longitude', ''],
              ['valueCapex', 'Value limit (₹, 0 for none)', 'col-span-2'],
            ].map(([key, name, span]) => (
              <label key={key} className={span}>
                <span className={labelClass}>{name}</span>
                <input type='number' step='any' value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputClass} />
              </label>
            ))}
            <label className='col-span-2 flex items-center gap-2 text-sm font-medium text-ink'>
              <input type='checkbox' className={checkboxClass} checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              6-hour delivery active
            </label>
          </div>
          {error && <p className='mb-4 text-sm font-medium text-bad-fg'>{error}</p>}
          <div className='flex justify-end gap-2'>
            <button type='button' onClick={onClose} className={plainButton}>
              Cancel
            </button>
            <button type='submit' disabled={saving} className={primaryButton}>
              {saving && <Loader2 size={16} className='animate-spin' />} Save
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function ExpressDelivery() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', status: '', page: 1 });
  const [search, setSearch] = useState('');
  const [file, setFile] = useState(null);
  const [editing, setEditing] = useState(null);
  const fileInputRef = useRef(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = (latest.current += 1);
    try {
      const result = await call(`/pincodes?${new URLSearchParams(filters)}`);
      if (request !== latest.current) return; // a newer search has started
      setData(result);
      setError('');
    } catch (err) {
      if (request === latest.current) setError(err.message);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  if (error && !data) {
    return (
      <div className='rounded-[8px] border border-hairline-soft bg-panel p-8 text-center'>
        <p className='text-sm font-medium text-bad-fg'>{error}</p>
        <button type='button' onClick={load} className={`${plainButton} mt-4`}>
          Try again
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <p className='flex items-center justify-center gap-2 py-16 text-sm text-ink-soft'>
        <Loader2 size={18} className='animate-spin' /> Loading
      </p>
    );
  }

  const { counts, rows, lastImport } = data;
  return (
    <div className='space-y-6'>
      <Settings data={data} onSaved={load} />

      <section className='overflow-hidden rounded-[8px] border border-hairline-soft bg-panel'>
        <div className='flex flex-col gap-4 border-b border-hairline-soft p-6 lg:flex-row lg:items-center lg:justify-between'>
          <div>
            <h2 className='text-lg font-bold text-ink'>Pincode list</h2>
            <p className='mt-1 text-sm text-ink-soft'>
              {lastImport
                ? `Last import: ${lastImport.fileName}, ${dateTime(lastImport.at)} by ${lastImport.by}`
                : 'Import the courier file as CSV, with PINCODE, VALUE CAPEX, DELIVERY, 6 HOURS TAT and ACTIVE columns.'}
            </p>
          </div>
          <button type='button' onClick={() => fileInputRef.current?.click()} className={`${primaryButton} shrink-0`}>
            <FileDown size={16} /> Import CSV
          </button>
          <input
            ref={fileInputRef}
            type='file'
            accept='.csv'
            aria-label='6-hour delivery CSV'
            className='hidden'
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              e.target.value = '';
            }}
          />
        </div>

        <div className='flex flex-col gap-3 px-6 py-4 lg:flex-row lg:items-center lg:justify-between'>
          <div className='flex flex-wrap gap-2'>
            {[['', `All ${counts.total}`], ...Object.entries(STATUS).map(([key, s]) => [key, `${s.label} ${counts[key]}`])].map(([key, label]) => (
              <button
                key={key || 'all'}
                type='button'
                aria-pressed={filters.status === key}
                onClick={() => setFilters({ ...filters, status: key, page: 1 })}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${filters.status === key ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-hairline bg-panel text-ink hover:bg-row-hover'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilters({ ...filters, q: search.trim(), page: 1 });
            }}
            className='relative w-full lg:max-w-xs'
          >
            <Search size={16} className='absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted' />
            <input type='search' value={search} onChange={(e) => setSearch(e.target.value)} placeholder='Pincode or city, then Enter' aria-label='Search pincode or city' className={`${inputClass} pl-9`} />
          </form>
        </div>

        <div className='overflow-x-auto'>
          <table className='w-full min-w-[720px] text-left text-sm'>
            <thead>
              <tr className='border-y border-hairline-soft text-xs font-semibold text-ink-soft'>
                {['Pincode', 'City', 'Nearest store', 'Value limit', 'Status'].map((heading) => (
                  <th key={heading} className='px-6 py-3 font-semibold'>
                    {heading}
                  </th>
                ))}
                <th className='px-6 py-3'>
                  <span className='sr-only'>Edit</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.pincode} className='border-b border-hairline-soft hover:bg-row-hover'>
                  <td className='px-6 py-3.5 font-bold text-ink'>{row.pincode}</td>
                  <td className='px-6 py-3.5 text-ink'>{row.city || '-'}</td>
                  <td className='px-6 py-3.5 text-ink-soft'>{row.nearest ? `${row.nearest.name}, ${row.nearest.km} km` : '-'}</td>
                  <td className='px-6 py-3.5 tabular-nums text-ink-soft'>{rupees(row.valueCapex)}</td>
                  <td className='px-6 py-3.5'>
                    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[row.status].className}`}>{STATUS[row.status].label}</span>
                  </td>
                  <td className='px-6 py-3.5 text-right'>
                    <button type='button' aria-label={`Edit ${row.pincode}`} onClick={() => setEditing(row)} className='p-1 text-ink-muted transition-colors hover:text-ink'>
                      <Pencil size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className='p-10 text-center text-sm text-ink-soft'>{counts.total ? 'No pincodes match.' : 'No pincodes yet. Import a CSV to start.'}</p>}
        </div>

        {data.pages > 1 && (
          <div className='flex items-center justify-between px-6 py-4'>
            <span className='text-sm text-ink-soft'>
              Page {data.page} of {data.pages}
            </span>
            <div className='flex gap-2'>
              <button type='button' disabled={data.page <= 1} onClick={() => setFilters({ ...filters, page: data.page - 1 })} className={plainButton}>
                Previous
              </button>
              <button type='button' disabled={data.page >= data.pages} onClick={() => setFilters({ ...filters, page: data.page + 1 })} className={plainButton}>
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {file && (
        <ImportDialog
          file={file}
          onClose={() => setFile(null)}
          onImported={() => {
            setFile(null);
            load();
          }}
        />
      )}
      {editing && (
        <EditDialog
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}
