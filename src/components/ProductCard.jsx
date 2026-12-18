import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { NO_IMAGE } from '../services/products';
import PriceTag from './PriceTag';
import YouTubeLink from './YouTubeLink';
import { useCart } from '../context/CartContext';
import { apiErrorMessage } from '../services/account';


// Card for a Supabase website product. `compact` is the fixed-width version
// used in horizontal rows. The whole card links to the product (stretched
// link); the cart button sits above that link.
export default function ProductCard({ product, compact = false }) {
  const { user, addToCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState('idle'); // idle | adding | added

  const handleAdd = async () => {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setState('adding');
    try {
      await addToCart(product);
      setState('added');
      setTimeout(() => setState('idle'), 1500);
    } catch (error) {
      setState('idle');
      alert(apiErrorMessage(error, 'Could not add to cart'));
    }
  };

  return (
    <div
      className={`${compact ? 'flex-none w-44 sm:w-56 md:w-64' : 'w-full'} relative bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group overflow-hidden`}
    >
      <div className="aspect-square relative bg-gray-50 overflow-hidden p-3 sm:p-4 flex items-center justify-center">
        <img
          src={product.image || NO_IMAGE}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
          onError={(e) => { e.target.src = NO_IMAGE; }}
        />
        {product.extraPrice && (
          <span className="absolute top-2 left-2 bg-green-600 text-white text-[10px] sm:text-xs font-bold px-2 py-1 rounded-md">
            {product.discountPercent}% OFF
          </span>
        )}
        {product.youtubeUrl && (
          <YouTubeLink url={product.youtubeUrl} productName={product.name} className="absolute top-2 right-2 z-10" />
        )}
      </div>
      <div className="p-3 sm:p-4 flex flex-col flex-1">
        <div className="text-[10px] sm:text-xs text-gray-400 font-bold uppercase mb-1">{product.categoryLabel}</div>
        <h3 className="font-bold text-gray-900 mb-2 line-clamp-2 text-sm sm:text-base group-hover:text-orange-600 transition-colors">
          <Link to={`/product/${product.id}`} className="after:absolute after:inset-0">{product.name}</Link>
        </h3>
        <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between gap-2">
          <PriceTag product={product} badge={false} />
          <button
            type="button"
            onClick={handleAdd}
            disabled={state === 'adding'}
            aria-label={`Add ${product.name} to cart`}
            title="Add to cart"
            className={`relative z-10 w-9 h-9 flex-none rounded-full flex items-center justify-center transition ${
              state === 'added' ? 'bg-green-600 text-white' : 'bg-black text-white hover:bg-orange-500'
            } disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed`}
          >
            {state === 'added' ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
