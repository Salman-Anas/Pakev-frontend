import axios from 'axios';
import { toProduct } from './products';

// The signed-in customer's profile and cart. Accounts and carts live in
// Supabase (website_customers / website_cart_items) but are only reachable
// through the backend, which holds the service key.

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const api = axios.create({ baseURL: `${BASE_URL}/api` });

const auth = (token) => (token ? { headers: { Authorization: `Bearer ${token}` } } : {});
const data = (res) => res.data;

export const apiErrorMessage = (error, fallback) =>
  error?.response?.data?.message || fallback;

// --- Profile ---
export const fetchMe = (token) => api.get('/auth/me', auth(token)).then(data);

export const updateMe = (token, fields) => api.put('/auth/me', fields, auth(token)).then(data);

export const uploadAvatar = (token, file) => {
  const form = new FormData();
  form.append('avatar', file);
  return api.post('/auth/me/avatar', form, auth(token)).then(data);
};

export const removeAvatar = (token) => api.delete('/auth/me/avatar', auth(token)).then(data);

// --- Cart ---
const toCartItems = ({ items }) => items.map(({ quantity, note, product }) => ({
  ...toProduct(product),
  available: product.is_available_on_website !== false,
  quantity,
  note: note || '',
}));

export const fetchCart = (token) => api.get('/cart', auth(token)).then(data).then(toCartItems);

export const addCartItem = (token, productId, quantity = 1) =>
  api.post('/cart/items', { productId, quantity }, auth(token)).then(data).then(toCartItems);

export const setCartItemQuantity = (token, productId, quantity) =>
  api.put(`/cart/items/${productId}`, { quantity }, auth(token)).then(data).then(toCartItems);

export const setCartItemNote = (token, productId, note) =>
  api.put(`/cart/items/${productId}`, { note }, auth(token)).then(data).then(toCartItems);

export const removeCartItem = (token, productId) =>
  api.delete(`/cart/items/${productId}`, auth(token)).then(data).then(toCartItems);

export const clearCartItems = (token) => api.delete('/cart', auth(token)).then(data).then(toCartItems);

// --- Orders (Supabase public.orders, order_type 'website') ---
export const fetchMyOrders = (token) => api.get('/website-orders', auth(token)).then(data);

/** Tracking of a WO- order (own, needs `token`) or any CO- customer order (token optional). */
export const fetchOrderTracking = (token, trackingId) =>
  api.get(`/website-orders/track/${encodeURIComponent(trackingId)}`, auth(token)).then(data);

/** Turns the whole cart into an order; the server empties the cart. */
export const placeOrder = (token, note = '') => api.post('/website-orders', { note }, auth(token)).then(data);

// --- Product reviews (Supabase website_product_reviews, through the backend) ---
/** Public: { average, count, reviews: [{ id, rating, comment, name, createdAt, edited }] } */
export const fetchProductReviews = (productId) =>
  api.get(`/product-reviews/${encodeURIComponent(productId)}`).then(data);

/** { canReview, review: { rating, comment } | null } for the signed-in customer. */
export const fetchMyReview = (token, productId) =>
  api.get(`/product-reviews/${encodeURIComponent(productId)}/mine`, auth(token)).then(data);

export const saveMyReview = (token, productId, rating, comment) =>
  api.put(`/product-reviews/${encodeURIComponent(productId)}/mine`, { rating, comment }, auth(token)).then(data);
