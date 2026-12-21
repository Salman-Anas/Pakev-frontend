import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useCart } from '../context/CartContext';
import { fetchMyOrders, fetchOrderTracking, apiErrorMessage } from '../services/account';
import { formatPrice, productImageUrl, NO_IMAGE } from '../services/products';
import { statusTone, normalizeTrackingId, formatDateTime, formatDate } from '../services/orderStatus';

// Track Orders (/track-orders/:trackingId). Anyone can track a customer care
// order (CO-, no personal details); a signed-in customer can also track their
// own website orders (WO-), listed below the search while undelivered. Dealer
// orders are never shown (the backend refuses them).

const pieces = (order) => order.items.reduce((n, item) => n + item.quantity, 0);

const StatusPill = ({ status }) => (
  <span className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${statusTone(status.key)}`}>{status.label}</span>
);

// One label / value per row.
const DetailRow = ({ label, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-6 py-3 border-b border-gray-100 last:border-0">
    <dt className="sm:w-40 flex-none text-sm text-gray-500">{label}</dt>
    <dd className="flex-1 min-w-0 text-sm font-medium text-gray-900 break-words">{children}</dd>
  </div>
);

function TrackingSteps({ steps }) {
  return (
    <ol className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
      {steps.map((step) => (
        <li key={step.key} className={`flex items-start gap-4 p-4 ${step.done ? 'bg-white' : 'bg-gray-50'}`}>
          <span
            className={`mt-0.5 flex-none h-6 w-6 rounded-full flex items-center justify-center ${step.done ? 'bg-green-600 text-white' : 'border-2 border-gray-300 bg-white'}`}
            aria-hidden="true"
          >
            {step.done && <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className={`font-semibold ${step.done ? 'text-gray-900' : 'text-gray-400'}`}>
                {step.label}
                <span className="sr-only">{step.done ? ' (done)' : ' (not yet)'}</span>
              </p>
              <p className="text-xs text-gray-500">{step.at ? formatDateTime(step.at) : step.done ? '' : 'Pending'}</p>
            </div>
            {step.detail && <p className="text-sm text-gray-600 mt-1 whitespace-pre-line">{step.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// What the battery department wrote while making each battery and when they
// handed it over.
function BatteryNotes({ notes }) {
  return (
    <div className="mb-8">
      <h3 className="font-bold mb-3">Battery progress</h3>
      <ol className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
        {notes.map((n) => (
          <li key={n.id} className="flex items-start gap-4 p-4 bg-white">
            <span
              className={`mt-0.5 flex-none h-6 w-6 rounded-full flex items-center justify-center ${n.status === 'delivered' ? 'bg-green-600 text-white' : 'bg-orange-500 text-white'}`}
              aria-hidden="true"
            >
              {n.status === 'delivered'
                ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                : <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-semibold text-gray-900">{n.label}</p>
                <p className="text-xs text-gray-500">{formatDateTime(n.at)}</p>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">{n.product}</p>
              {n.note && <p className="text-sm text-gray-700 mt-1 whitespace-pre-line break-words">{n.note}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function OrderTracking({ order, phone }) {
  const delivery = order.delivery || {};
  // Customer care can add charges or a discount on top of the items.
  const extra = Math.round(order.total - order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
  const finished = ['cancelled', 'refunded'].includes(order.status.key);

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <p className="text-xs text-gray-400 font-bold uppercase">Order</p>
          <h2 className="font-mono text-2xl font-bold">{order.trackingId}</h2>
          <p className="text-sm text-gray-500">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <StatusPill status={order.status} />
      </div>

      {finished ? (
        <div className="mb-8 bg-red-50 border border-red-100 text-red-800 p-4 rounded-2xl">
          <p className="font-bold">This order was {order.status.label.toLowerCase()}.</p>
          <p className="text-sm">Contact us on WhatsApp if you have any questions about it.</p>
        </div>
      ) : !order.verified ? (
        <div className="mb-8 bg-yellow-50 border border-yellow-100 text-yellow-900 p-4 rounded-2xl">
          <p className="font-bold">Awaiting confirmation</p>
          <p className="text-sm">You will be contacted soon{(delivery.phone || phone) ? ` on ${delivery.phone || phone}` : ''} to confirm your order, payment and delivery.</p>
        </div>
      ) : !order.dispatched ? (
        <div className="mb-8 bg-green-50 border border-green-100 text-green-900 p-4 rounded-2xl">
          <p className="font-bold">Verified</p>
          <p className="text-sm">Your order is confirmed and is being prepared at our warehouse. Tracking details will appear here once it is dispatched.</p>
        </div>
      ) : (
        <div className="mb-8">
          <h3 className="font-bold mb-3">Tracking</h3>
          <TrackingSteps steps={order.steps} />
          {order.proofPhotos.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-gray-700 mb-2">Parcel photos</p>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {order.proofPhotos.map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="flex-none">
                    <img src={src} alt={`Parcel ${i + 1} of ${order.proofPhotos.length}`} className="h-24 w-24 rounded-xl object-cover border border-gray-200" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {order.batteryNotes?.length > 0 && <BatteryNotes notes={order.batteryNotes} />}

      <h3 className="font-bold mb-1">Order details</h3>
      {order.kind === 'customer' && (
        <p className="text-xs text-gray-400 mb-1">Delivery details are not shown here for your privacy. Call us for anything about delivery.</p>
      )}
      <dl>
        <DetailRow label="Order number"><span className="font-mono">{order.trackingId}</span></DetailRow>
        <DetailRow label="Placed on">{formatDateTime(order.createdAt)}</DetailRow>
        <DetailRow label="Status">{order.status.label}</DetailRow>
        {order.items.map((item, i) => (
          <DetailRow key={`${item.productId}-${i}`} label={i === 0 ? 'Items' : ''}>
            <div className="flex items-center gap-3">
              <img
                src={productImageUrl(item.imagePath) || NO_IMAGE}
                alt=""
                className="w-10 h-10 rounded-lg object-contain bg-gray-50 flex-none"
                onError={(e) => { e.target.src = NO_IMAGE; }}
              />
              <span className="flex-1 min-w-0">
                {item.quantity} x {item.name}
                {item.note && <span className="block text-xs text-gray-500 font-normal mt-0.5">Note: {item.note}</span>}
                {order.canReview && (
                  <Link to={`/product/${item.productId}#reviews`} className="block text-xs font-bold text-orange-600 hover:underline mt-0.5">
                    Write a review
                  </Link>
                )}
              </span>
              <span className="whitespace-nowrap">{formatPrice(item.unitPrice * item.quantity)}</span>
            </div>
          </DetailRow>
        ))}
        {extra > 0 && <DetailRow label="Delivery & other charges">+ {formatPrice(extra)}</DetailRow>}
        {extra < 0 && <DetailRow label="Discount">- {formatPrice(-extra)}</DetailRow>}
        <DetailRow label="Total"><span className="text-base font-bold">{formatPrice(order.total)}</span></DetailRow>
        {order.note && <DetailRow label="Order note"><span className="whitespace-pre-line font-normal">{order.note}</span></DetailRow>}
        {delivery.name && <DetailRow label="Deliver to">{delivery.name}</DetailRow>}
        {delivery.phone && <DetailRow label="Phone">{delivery.phone}</DetailRow>}
        {delivery.address && <DetailRow label="Address">{delivery.address}</DetailRow>}
        {delivery.city && <DetailRow label="City">{delivery.city}</DetailRow>}
      </dl>
    </div>
  );
}

export default function TrackOrders() {
  const { trackingId } = useParams();
  const { user } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState(trackingId || '');
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(Boolean(user));
  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);

  const token = user?.token;

  useEffect(() => {
    if (!token) return;
    setLoadingOrders(true);
    fetchMyOrders(token)
      .then(setOrders)
      .catch((err) => console.error('Failed to load orders', err))
      .finally(() => setLoadingOrders(false));
  }, [token]);

  useEffect(() => {
    setQuery(trackingId || '');
    setError('');
    setNeedsLogin(false);
    setOrder(null);
    if (!trackingId) return undefined;

    window.scrollTo({ top: 0, behavior: 'smooth' });
    let cancelled = false;
    setLoadingOrder(true);
    fetchOrderTracking(token, trackingId)
      .then((data) => !cancelled && setOrder(data))
      .catch((err) => {
        if (cancelled) return;
        setNeedsLogin(err.response?.status === 401);
        setError(apiErrorMessage(err, 'Could not load this order'));
      })
      .finally(() => !cancelled && setLoadingOrder(false));
    return () => { cancelled = true; };
  }, [token, trackingId]);

  const handleSearch = (e) => {
    e.preventDefault();
    const id = normalizeTrackingId(query);
    if (!id) return;
    if (id === trackingId) return;
    navigate(`/track-orders/${encodeURIComponent(id)}`);
  };

  const activeOrders = orders.filter((o) => o.active);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-12">
        <h1 className="text-3xl font-bold mb-2">Track Orders</h1>
        <p className="text-gray-500 mb-6">
          Enter your order number{user ? ', or pick one of your orders below' : ''}.
        </p>

        <form onSubmit={handleSearch} className="flex gap-2 mb-8" role="search">
          <label htmlFor="tracking-number" className="sr-only">Order number</label>
          <input
            id="tracking-number"
            value={query}
            onChange={(e) => setQuery(e.target.value.toUpperCase())}
            placeholder="e.g. CO-000123 or WO-000123"
            autoComplete="off"
            className="flex-1 min-w-0 p-3 border border-gray-300 rounded-xl font-mono outline-none focus:ring-2 focus:ring-orange-500"
          />
          <button type="submit" className="px-6 py-3 bg-black text-white font-bold rounded-xl hover:bg-orange-600 transition">
            Track
          </button>
        </form>

        {trackingId && (
          <section className="mb-10" aria-live="polite">
            {loadingOrder ? (
              <div className="bg-white rounded-3xl border border-gray-100 p-10 text-center text-gray-400">Loading order...</div>
            ) : error ? (
              <div className="bg-red-50 border border-red-100 text-red-700 p-4 rounded-2xl">
                {error}
                {needsLogin && (
                  <Link to="/login" state={{ from: location.pathname }} className="ml-2 font-bold underline">Log in</Link>
                )}
              </div>
            ) : order ? (
              <OrderTracking order={order} phone={user?.phone} />
            ) : null}
          </section>
        )}

        {user && (
        <section>
          <h2 className="text-xl font-bold mb-4">Your orders in progress</h2>
          {loadingOrders ? (
            <p className="text-gray-400">Loading...</p>
          ) : activeOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-500">
              <p className="mb-4">You have no orders on the way.</p>
              <Link to="/" className="px-6 py-2 bg-orange-500 text-white rounded-lg font-bold">Browse Products</Link>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {activeOrders.map((o) => (
                <li key={o.id}>
                  <Link
                    to={`/track-orders/${o.trackingId}`}
                    aria-current={o.trackingId === trackingId ? 'page' : undefined}
                    className={`block bg-white rounded-2xl border p-4 hover:shadow-md transition ${o.trackingId === trackingId ? 'border-orange-500 ring-1 ring-orange-500' : 'border-gray-100'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono font-bold">{o.trackingId}</p>
                        <p className="text-xs text-gray-500">{formatDate(o.createdAt)} · {pieces(o)} {pieces(o) === 1 ? 'item' : 'items'}</p>
                      </div>
                      <StatusPill status={o.status} />
                    </div>
                    <p className="mt-3 font-bold">{formatPrice(o.total)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}
      </main>
    </div>
  );
}
