// Pill colours for the status keys the backend sends (routes/websiteOrderRoutes.js).
const TONES = {
  pending: 'bg-yellow-100 text-yellow-800',
  verified: 'bg-green-100 text-green-700',
  dispatched: 'bg-blue-100 text-blue-700',
  assembly: 'bg-blue-100 text-blue-700',
  assembled: 'bg-blue-100 text-blue-700',
  logistics: 'bg-indigo-100 text-indigo-700',
  sent: 'bg-indigo-100 text-indigo-700',
  delivered: 'bg-gray-100 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
  refunded: 'bg-red-100 text-red-700',
};

export const statusTone = (key) => TONES[key] || 'bg-gray-100 text-gray-700';

/** "wo123" / "co-12" -> "WO-000123" / "CO-000012"; anything else trimmed and upper-cased. */
export const normalizeTrackingId = (value) => {
  const text = String(value || '').trim().toUpperCase().replace(/\s+/g, '');
  const m = text.match(/^(WO|CO)-?(\d{1,6})$/);
  return m ? `${m[1]}-${m[2].padStart(6, '0')}` : text;
};

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
