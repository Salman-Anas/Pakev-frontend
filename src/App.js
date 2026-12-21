import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import HomePage from './pages/HomePage';
import EVCalculator from './pages/EVCalculator';
import LoadCalculator from './pages/LoadCalculator';
import CategoryProducts from './pages/CategoryProducts';
import ProductDisplay from './pages/ProductDisplay';
import CartPage from './pages/CartPage';
import SearchPage from './pages/SearchPage';
import BranchesPage from './pages/BranchesPage';
import AboutUs from './pages/AboutUs';
import MyApps from './pages/MyApps';
import Register from './pages/Register';
import Login from './pages/Login';
import ProfilePage from './pages/ProfilePage';
import TrackOrders from './pages/TrackOrders';
import WarehouseUploads from './pages/WarehouseUploads';
import { CartProvider } from './context/CartContext';

export default function App() {
  const GOOGLE_CLIENT_ID = "386543108130-44n5t7m2j3pq0u4kjd0bcsd782eed7a1.apps.googleusercontent.com"; 

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <CartProvider>
        <Router>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/ev-calculator" element={<EVCalculator />} />
            <Route path="/load-calculator" element={<LoadCalculator />} />
            <Route path="/category/:categorySlug" element={<CategoryProducts />} />
            <Route path="/product/:id" element={<ProductDisplay />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/branches" element={<BranchesPage />} />
            <Route path="/about-us" element={<AboutUs />} />
            <Route path="/my-apps" element={<MyApps />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/track-orders" element={<TrackOrders />} />
            <Route path="/track-orders/:trackingId" element={<TrackOrders />} />
            <Route path="/warehouse_Uploads" element={<WarehouseUploads />} />
            {/* Links the warehouse app printed before /warehouse_Uploads */}
            <Route path="/video-upload" element={<WarehouseUploads />} />
            <Route path="/photo-upload" element={<WarehouseUploads />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </CartProvider>
    </GoogleOAuthProvider>
  );
}