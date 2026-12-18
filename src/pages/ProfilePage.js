import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useCart } from '../context/CartContext';
import ProfileDetailsForm from '../components/ProfileDetailsForm';
import { fetchMyOrders } from '../services/account';
import { formatPrice, productImageUrl, NO_IMAGE } from '../services/products';
import { statusTone, formatDate } from '../services/orderStatus';

const TABS = ['details', 'orders'];
const TAB_LABELS = { details: 'My Details', orders: 'My Orders' };

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, logoutUser } = useCart(); 
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const requested = searchParams.get('tab');
    if (TABS.includes(requested)) return requested;
    return user && !user.profileComplete ? 'details' : 'orders';
  });

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);


  useEffect(() => {
    if (!user) {
      navigate('/login');
    } else {
      fetchOrders();
    }
  }, [user?.id, navigate]);

  const fetchOrders = async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      setOrders(await fetchMyOrders(user.token));
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to log out?")) {
      logoutUser(); 
      navigate('/');
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-12">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
          {/* ... Header Content ... */}
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-orange-100 text-orange-600 rounded-full overflow-hidden flex items-center justify-center text-3xl font-bold border-4 border-white shadow-lg">
              {user.avatarUrl
                ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                : (user.name || '?').charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
              <p className="text-gray-500 mt-1">Hello, <span className="font-semibold text-black">{user.name}</span></p>
              <p className="text-sm text-gray-400">{user.email || user.phone}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="mt-6 md:mt-0 px-6 py-2 border-2 border-red-100 text-red-500 font-bold rounded-xl hover:bg-red-50 hover:border-red-200 transition">Log Out</button>
        </div>

        <div className="flex space-x-2 mb-8 overflow-x-auto pb-2 scrollbar-hide">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative px-8 py-3 rounded-full font-bold capitalize whitespace-nowrap transition-all duration-300 ${
                activeTab === tab 
                  ? 'bg-black text-white shadow-lg transform scale-105' 
                  : 'bg-white text-gray-500 hover:bg-gray-100 border border-transparent hover:border-gray-200'
              }`}
            >
              {TAB_LABELS[tab]}
              {tab === 'details' && !user.profileComplete && (
                <span className="absolute top-0 right-1 bg-red-600 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center">1</span>
              )}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 min-h-[400px] animate-fade-in">
          
          {activeTab === 'details' && <ProfileDetailsForm />}

          {activeTab === 'orders' && (
            loadingOrders ? <div className="flex justify-center items-center h-64 text-gray-400">Loading orders...</div> :
            orders.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <p className="mb-4">No orders yet</p>
                <button onClick={() => navigate('/')} className="px-6 py-2 bg-orange-500 text-white rounded-lg font-bold">Browse Products</button>
              </div>
            ) :
            <div className="space-y-4">
                {orders.map((order) => (
                  <Link
                    key={order.id}
                    to={`/track-orders/${order.trackingId}`}
                    className="block border border-gray-200 rounded-2xl p-4 sm:p-6 hover:shadow-md hover:border-orange-300 transition"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-3 mb-4 border-b border-gray-100 pb-4">
                      <div>
                        <span className="text-xs text-gray-400 font-bold uppercase">Order</span>
                        <p className="font-mono font-bold text-gray-800">{order.trackingId}</p>
                        <p className="text-xs text-gray-500">{formatDate(order.createdAt)}</p>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold mb-1 ${statusTone(order.status.key)}`}>{order.status.label}</span>
                        <span className="text-lg font-bold">{formatPrice(order.total)}</span>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-3 text-sm">
                          <img
                            src={productImageUrl(item.imagePath) || NO_IMAGE}
                            alt=""
                            className="w-10 h-10 rounded-lg object-contain bg-gray-50 flex-none"
                            onError={(e) => { e.target.src = NO_IMAGE; }}
                          />
                          <span className="flex-1 min-w-0 text-gray-600 truncate">{item.quantity} x {item.name}</span>
                          <span className="font-medium whitespace-nowrap">{formatPrice(item.unitPrice * item.quantity)}</span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-sm font-bold text-orange-600">Track order &rarr;</p>
                  </Link>
                ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
