import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Clock, Package, TriangleAlert } from 'lucide-react';
import { api } from '../api.js';
import { BloodTypeBadge, Card, PageHeader, StatusBadge, formatDate, relativeExpiry } from '../components/ui.jsx';

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/dashboard').then(setData);
  }, []);

  if (!data) return <p className="text-sm text-slate-500">Loading...</p>;

  const maxAvailable = Math.max(1, ...data.byType.map((t) => t.available));
  const stats = [
    { label: 'Total units', value: data.total, hint: `${data.issued} issued so far`, icon: Package, tone: 'bg-slate-100 text-slate-600' },
    { label: 'Available units', value: data.available, hint: 'Not issued and not expired', icon: CircleCheck, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Expiring soon', value: data.expiringSoon, hint: 'Within the next 7 days', icon: Clock, tone: 'bg-amber-50 text-amber-600' },
    { label: 'Expired units', value: data.expired, hint: 'Must not be issued', icon: TriangleAlert, tone: 'bg-red-50 text-red-600' },
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of the current blood inventory." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map(({ label, value, hint, icon: Icon, tone }) => (
          <Card key={label} className="p-4 sm:p-5">
            <div className="flex items-start justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}>
                <Icon size={16} />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold sm:text-3xl">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="p-4 sm:p-5 xl:col-span-2">
          <h2 className="font-semibold">Available inventory by blood type</h2>
          <p className="mb-4 text-sm text-slate-500">Usable units for each of the eight ABO/Rh types.</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {data.byType.map((t) => (
              <div key={t.type} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <BloodTypeBadge type={t.type} />
                  <span className="text-xs text-slate-400">{t.total} total</span>
                </div>
                <p className="mt-2 text-2xl font-bold">{t.available}</p>
                <p className="text-xs text-slate-500">available</p>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                  <div className="h-1.5 rounded-full bg-brand" style={{ width: `${(t.available / maxAvailable) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-semibold">Expiration alerts</h2>
              <p className="text-sm text-slate-500">Expired or expiring within 7 days</p>
            </div>
            <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">{data.alerts.length}</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {data.alerts.length === 0 && <li className="p-5 text-sm text-slate-500">No alerts right now.</li>}
            {data.alerts.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <BloodTypeBadge type={u.blood_type} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{u.unit_code}</p>
                  <p className="text-xs text-slate-500">
                    {relativeExpiry(u.days_left)} · {formatDate(u.expiration_date)}
                  </p>
                </div>
                <StatusBadge status={u.status} />
              </li>
            ))}
          </ul>
          <Link to="/inventory" className="block border-t border-slate-100 px-5 py-3 text-sm font-medium text-brand hover:underline">
            View full inventory &rarr;
          </Link>
        </Card>
      </div>
    </>
  );
}
