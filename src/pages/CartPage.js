import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import QuantityInput from '../components/QuantityInput';
import CartItemNote from '../components/CartItemNote';
import { useCart } from '../context/CartContext';
import { formatPrice, NO_IMAGE } from '../services/products';
import { apiErrorMessage } from '../services/account';

export default function CartPage() {
  const { user, cartItems, removeFromCart, updateQuantity, updateNote, placeOrder, getCartTotal } = useCart();
  const navigate = useNavigate();

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [orderNote, setOrderNote] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login', { state: { from: '/cart' } });
    }
  }, [user, navigate]);

  if (!user) return null;

  const unavailable = cartItems.filter((item) => !item.available);
  const subtotal = getCartTotal();
  const canOrder = user.profileComplete && cartItems.length > 0 && unavailable.length === 0;

  const handlePlaceOrder = async () => {
    setError('');
    setPlacing(true);
    try {
      setPlacedOrder(await placeOrder(orderNote.trim()));
      setOrderNote('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not place your order. Please try again.'));
    } finally {
      setPlacing(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
        <Navbar />
        <main className="max-w-xl mx-auto px-4 py-16">
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 text-center">
            <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            </div>
            <h1 className="text-2xl font-bold mb-1">Order placed</h1>
            <p className="text-gray-500 mb-6">Order number <span className="font-mono font-bold text-gray-900">{placedOrder.trackingId}</span></p>
            <div className="text-left bg-gray-50 rounded-2xl p-4 text-sm space-y-1 mb-6">
              <div className="flex justify-between"><span className="text-gray-500">Total</span><span className="font-bold">{formatPrice(placedOrder.total)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Status</span><span className="font-semibold text-yellow-700">Awaiting confirmation</span></div>
            </div>
            <p className="text-sm text-gray-500 mb-6">Our team will confirm your order and contact you on {user.phone} about payment and delivery.</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to={`/track-orders/${placedOrder.trackingId}`} className="px-6 py-3 bg-black text-white font-bold rounded-xl hover:bg-orange-600 transition">Track this order</Link>
              <Link to="/" className="px-6 py-3 border border-gray-300 font-bold rounded-xl hover:bg-gray-50 transition">Continue shopping</Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 py-8 sm:py-12">
        <h1 className="text-3xl font-bold mb-8">Shopping Cart</h1>

        {cartItems.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl shadow-sm border border-gray-100">
            <div className="text-6xl mb-4">🛒</div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Your cart is empty</h2>
            <p className="text-gray-500 mb-6">Looks like you haven't added anything yet.</p>
            <Link to="/" className="px-8 py-3 bg-black text-white font-bold rounded-xl hover:bg-gray-800 transition">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-8">
            <div className="flex-1 space-y-4 min-w-0">
              {cartItems.map((item) => (
                <div key={item.id} className={`bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4 ${item.available ? '' : 'opacity-60'}`}>
                  <Link to={`/product/${item.id}`} className="w-20 h-20 sm:w-24 sm:h-24 bg-gray-50 rounded-xl overflow-hidden flex-shrink-0">
                    <img
                      src={item.image || NO_IMAGE}
                      alt={item.name}
                      className="w-full h-full object-contain"
                      onError={(e) => { e.target.src = NO_IMAGE; }}
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <Link to={`/product/${item.id}`} className="font-bold text-gray-900 line-clamp-2 hover:text-orange-600">{item.name}</Link>
                    <p className="text-sm text-gray-500">
                      {formatPrice(item.price)} each
                      {item.extraPrice && <del className="ml-2 text-xs text-gray-400">{formatPrice(item.extraPrice)}</del>}
                    </p>
                    {!item.available && <p className="text-xs font-bold text-red-600 mt-1">No longer available - remove it to continue</p>}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <QuantityInput
                        size="sm"
                        value={item.quantity}
                        onChange={(quantity) => updateQuantity(item.id, quantity)}
                        disabled={!item.available}
                      />
                      <div className="text-right">
                        <span className="font-bold text-lg block">{formatPrice(item.price * item.quantity)}</span>
                        <button onClick={() => removeFromCart(item.id)} className="text-xs text-red-500 hover:text-red-700 hover:underline">Remove</button>
                      </div>
                    </div>

                    <CartItemNote item={item} disabled={!item.available} onSave={(note) => updateNote(item.id, note)} />
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:w-96">
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 lg:sticky lg:top-24 space-y-6">
                <div>
                  <h2 className="text-xl font-bold mb-4">Order Summary</h2>
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>Items</span>
                    <span>{cartItems.filter((item) => item.available).reduce((n, item) => n + item.quantity, 0)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-gray-900 text-lg">Total</span>
                    <span className="font-bold text-xl text-gray-900">{formatPrice(subtotal)}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Online prices. We'll confirm delivery and payment with you.</p>
                </div>

                <div className="border-t border-gray-100 pt-6">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="font-bold">Deliver to</h2>
                    <Link to="/profile?tab=details" className="text-sm text-orange-600 font-bold hover:underline">{user.profileComplete ? 'Edit' : 'Add details'}</Link>
                  </div>
                  {user.profileComplete ? (
                    <div className="text-sm text-gray-600 space-y-0.5">
                      <p className="font-semibold text-gray-900">{user.name}</p>
                      <p>{user.phone}</p>
                      <p>{user.address}</p>
                      <p>{user.city}</p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 bg-red-50 border border-red-100 text-red-800 p-3 rounded-xl text-sm">
                      <span className="flex-none h-5 w-5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">1</span>
                      <p>Add your phone number, address and city before placing an order.</p>
                    </div>
                  )}
                </div>

                {user.profileComplete && (
                  <div className="border-t border-gray-100 pt-6">
                    <label htmlFor="order-note" className="font-bold block mb-1">
                      Note for your order <span className="text-gray-400 font-normal text-sm">(optional)</span>
                    </label>
                    <textarea
                      id="order-note"
                      rows="3"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value.slice(0, 500))}
                      placeholder="Delivery timing, a landmark, or anything else we should know"
                      className="w-full text-sm p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                    />
                    <p className="text-[11px] text-gray-400 text-right">{orderNote.length}/500</p>
                  </div>
                )}

                {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">{error}</div>}

                {user.profileComplete ? (
                  <button
                    onClick={handlePlaceOrder}
                    disabled={!canOrder || placing}
                    className="w-full bg-black text-white font-bold py-4 rounded-xl hover:bg-orange-500 hover:text-black transition shadow-lg disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:cursor-not-allowed"
                  >
                    {placing ? 'Placing order...' : unavailable.length ? 'Remove unavailable items' : 'Place Order'}
                  </button>
                ) : (
                  <button
                    onClick={() => navigate('/profile?tab=details')}
                    className="w-full bg-gray-200 text-gray-800 font-bold py-4 rounded-xl hover:bg-gray-300 transition"
                  >
                    Complete your details to order
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
