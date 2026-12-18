import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import {
  fetchMe,
  fetchCart,
  addCartItem,
  setCartItemQuantity,
  removeCartItem,
  clearCartItems,
  placeOrder as placeOrderRequest,
  setCartItemNote,
} from '../services/account';
import { MAX_QUANTITY } from '../components/QuantityInput';

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

const readStoredUser = () => {
  try {
    const userInfo = localStorage.getItem('userInfo');
    return userInfo ? JSON.parse(userInfo) : null;
  } catch (error) {
    console.error("Failed to parse user info", error);
    return null;
  }
};

// Carts used to be kept in localStorage per user (cart_<id>) and the old
// website admin kept its session token there (adminUser); drop both.
const dropLegacyLocalCarts = () => {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('cart_') || key === 'adminUser')
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // storage unavailable: nothing to clean
  }
};

const storeUser = (next) => {
  localStorage.setItem('userInfo', JSON.stringify(next));
  return next;
};

export const CartProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [cartItems, setCartItems] = useState([]);
  const token = user?.token;

  useEffect(dropLegacyLocalCarts, []);

  // --- Auth Helpers ---
  const loginUser = (userData) => {
    setUser(storeUser(userData));
  };

  const logoutUser = useCallback(() => {
    localStorage.removeItem('userInfo');
    setUser(null);
    setCartItems([]);
  }, []);

  /** Merge fresh profile fields (from /auth/me or a profile save) into the session. */
  const updateUser = useCallback((profile) => {
    setUser((prev) => (prev ? storeUser({ ...prev, ...profile, token: prev.token }) : prev));
  }, []);

  // Refresh the profile on load: picks up phone/address/city/avatar, and moves
  // sessions from before the Supabase switch onto the new account shape.
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    fetchMe(token)
      .then((profile) => !cancelled && updateUser(profile))
      .catch((error) => {
        if (!cancelled && error.response?.status === 401) logoutUser();
      });
    return () => { cancelled = true; };
  }, [token, updateUser, logoutUser]);

  const reloadCart = useCallback(() => {
    if (!token) return Promise.resolve();
    return fetchCart(token)
      .then(setCartItems)
      .catch((error) => console.error('Failed to load cart', error));
  }, [token]);

  useEffect(() => {
    if (!token) {
      setCartItems([]);
      return;
    }
    reloadCart();
  }, [token, reloadCart]);

  // --- Cart Actions ---
  // addToCart throws so the caller can show the message; the others update the
  // screen first and fall back to the server's copy if the request fails.
  const addToCart = async (product, quantity = 1) => {
    if (!token) throw new Error('Please log in to add items to your cart');
    setCartItems(await addCartItem(token, product.id, quantity));
  };

  const removeFromCart = async (productId) => {
    setCartItems((prev) => prev.filter((item) => item.id !== productId));
    try {
      setCartItems(await removeCartItem(token, productId));
    } catch (error) {
      console.error('Failed to remove item', error);
      reloadCart();
    }
  };

  const updateQuantity = async (productId, newQuantity) => {
    if (newQuantity < 1 || newQuantity > MAX_QUANTITY) return;
    setCartItems((prev) => prev.map((item) => (item.id === productId ? { ...item, quantity: newQuantity } : item)));
    try {
      setCartItems(await setCartItemQuantity(token, productId, newQuantity));
    } catch (error) {
      console.error('Failed to update quantity', error);
      reloadCart();
    }
  };

  const clearCart = async () => {
    setCartItems([]);
    if (!token) return;
    try {
      await clearCartItems(token);
    } catch (error) {
      console.error('Failed to clear cart', error);
      reloadCart();
    }
  };

  /** Saves a line's note. Throws so the caller can say it did not save. */
  const updateNote = async (productId, note) => {
    setCartItems((prev) => prev.map((item) => (item.id === productId ? { ...item, note } : item)));
    setCartItems(await setCartItemNote(token, productId, note));
  };

  /** Places the cart as an order. Throws on failure; the cart is emptied on success. */
  const placeOrder = async (note = '') => {
    const order = await placeOrderRequest(token, note);
    setCartItems([]);
    return order;
  };

  const getCartCount = () => {
    return cartItems.reduce((total, item) => total + item.quantity, 0);
  };

  // Items hidden from the website since they were added cannot be ordered.
  const getCartTotal = () => {
    return cartItems
      .filter((item) => item.available)
      .reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  return (
    <CartContext.Provider
      value={{
        user,
        loginUser,
        logoutUser,
        updateUser,
        cartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        placeOrder,
        updateNote,
        getCartCount,
        getCartTotal
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
