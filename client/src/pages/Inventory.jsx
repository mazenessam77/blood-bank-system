import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { api } from '../api.js';
import {
  BLOOD_TYPES,
  STATUSES,
  BloodTypeBadge,
  Card,
  PageHeader,
  StatusBadge,
  formatDate,
  relativeExpiry,
} from '../components/ui.jsx';

const selectCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand';

export default function Inventory() {
  const [units, setUnits] = useState([]);
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    api(`/units?${params}`).then(setUnits);
  }, [type, status, q]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const issue = async (unit) => {
    if (!window.confirm(`Issue unit ${unit.unit_code} (${unit.blood_type})?`)) return;
    setError('');
    try {
      await api(`/units/${unit.id}/issue`, { method: 'POST' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Blood Inventory"
        subtitle="All blood units with their current status."
        action={
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-dark sm:py-2"
          >
            <Plus size={16} /> Add blood unit
          </button>
        }
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row">
          <div className="relative md:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search unit code"
              className={`${selectCls} pl-9`}
            />
          </div>
          <select value={type} onChange={(e) => setType(e.target.value)} className={selectCls}>
            <option value="">All blood types</option>
            {BLOOD_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectCls}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        <ul className="divide-y divide-slate-100 md:hidden">
          {units.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">No units match these filters.</li>}
          {units.map((u) => (
            <li key={u.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{u.unit_code}</span>
                  <BloodTypeBadge type={u.blood_type} />
                </div>
                <StatusBadge status={u.status} />
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <div className="text-xs text-slate-500">
                  <p>Received {formatDate(u.received_date)}</p>
                  <p>Expires {formatDate(u.expiration_date)}</p>
                  {u.status !== 'Issued' && <p className={expiryTone(u.status)}>{relativeExpiry(u.days_left)}</p>}
                </div>
                <IssueAction unit={u} onIssue={issue} />
              </div>
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Unit code</th>
                <th className="px-4 py-3 font-semibold">Blood type</th>
                <th className="px-4 py-3 font-semibold">Received</th>
                <th className="px-4 py-3 font-semibold">Expires</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {units.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No units match these filters.</td></tr>
              )}
              {units.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{u.unit_code}</td>
                  <td className="px-4 py-3"><BloodTypeBadge type={u.blood_type} /></td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(u.received_date)}</td>
                  <td className="px-4 py-3">
                    <p className="text-slate-700">{formatDate(u.expiration_date)}</p>
                    {u.status !== 'Issued' && (
                      <p className={`text-xs ${expiryTone(u.status)}`}>{relativeExpiry(u.days_left)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                  <td className="px-4 py-3 text-right"><IssueAction unit={u} onIssue={issue} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {showAdd && <AddUnitModal onClose={() => setShowAdd(false)} onSaved={() => { setShowAdd(false); load(); }} />}
    </>
  );
}

function expiryTone(status) {
  if (status === 'Expired') return 'text-red-600';
  if (status === 'Expiring soon') return 'text-amber-600';
  return 'text-slate-400';
}

function IssueAction({ unit, onIssue }) {
  if (unit.status === 'Issued') return <span className="text-slate-300">&mdash;</span>;
  if (unit.status === 'Expired') return <span className="text-xs text-slate-400">Cannot issue</span>;
  return (
    <button
      onClick={() => onIssue(unit)}
      className="rounded-md border border-red-200 px-4 py-1.5 text-xs font-medium text-brand hover:bg-red-50"
    >
      Issue
    </button>
  );
}

function AddUnitModal({ onClose, onSaved }) {
  const today = new Date().toISOString().slice(0, 10);
  const in42 = new Date(Date.now() + 42 * 864e5).toISOString().slice(0, 10);
  const [form, setForm] = useState({ blood_type: 'O+', received_date: today, expiration_date: in42 });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api('/units', { method: 'POST', body: form });
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4">
      <form onSubmit={submit} className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:max-w-md sm:rounded-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Add blood unit</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>
        <label className="mb-1 block text-sm font-medium">Blood type</label>
        <select value={form.blood_type} onChange={set('blood_type')} className={`${selectCls} mb-4`}>
          {BLOOD_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <label className="mb-1 block text-sm font-medium">Received date</label>
        <input type="date" value={form.received_date} onChange={set('received_date')} className={`${selectCls} mb-4`} required />
        <label className="mb-1 block text-sm font-medium">Expiration date</label>
        <input type="date" value={form.expiration_date} onChange={set('expiration_date')} className={`${selectCls} mb-4`} required />
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
          <button className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Save unit</button>
        </div>
      </form>
    </div>
  );
}
