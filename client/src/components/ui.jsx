export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const STATUSES = ['Available', 'Expiring soon', 'Expired', 'Issued'];

export function formatDate(value) {
  const d = typeof value === 'string' && value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(value) {
  const d = new Date(value);
  const date = formatDate(d);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} at ${time}`;
}

export function relativeExpiry(days) {
  if (days < 0) return `Expired ${-days} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'Expires today';
  return `Expires in ${days} day${days === 1 ? '' : 's'}`;
}

export function BloodTypeBadge({ type }) {
  return (
    <span className="inline-flex min-w-9 justify-center rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-brand">
      {type}
    </span>
  );
}

const STATUS_STYLES = {
  Available: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Expiring soon': 'border-amber-200 bg-amber-50 text-amber-700',
  Expired: 'border-red-200 bg-red-50 text-red-700',
  Issued: 'border-slate-200 bg-slate-100 text-slate-600',
};

export function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function Card({ className = '', children }) {
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}
