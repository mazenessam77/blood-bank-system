import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { BloodTypeBadge, Card, PageHeader, formatDateTime } from '../components/ui.jsx';

function ActionBadge({ action }) {
  const tone = action === 'Issued' ? 'border-slate-200 bg-slate-100 text-slate-600' : 'border-sky-200 bg-sky-50 text-sky-700';
  return <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>{action}</span>;
}

export default function Transactions() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    api('/transactions').then(setRows);
  }, []);

  return (
    <>
      <PageHeader title="Transaction History" subtitle="Read-only log of every unit received and issued." />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-slate-100 md:hidden">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{t.unit_code}</span>
                  <BloodTypeBadge type={t.blood_type} />
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {t.staff_name} · {formatDateTime(t.created_at)}
                </p>
              </div>
              <ActionBadge action={t.action} />
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Unit code</th>
                <th className="px-4 py-3 font-semibold">Blood type</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Staff member</th>
                <th className="px-4 py-3 font-semibold">Date &amp; time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{t.unit_code}</td>
                  <td className="px-4 py-3"><BloodTypeBadge type={t.blood_type} /></td>
                  <td className="px-4 py-3"><ActionBadge action={t.action} /></td>
                  <td className="px-4 py-3 text-slate-600">{t.staff_name}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
