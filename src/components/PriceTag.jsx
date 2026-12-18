import React from 'react';
import { formatPrice } from '../services/products';

const SIZES = {
  sm: { price: 'text-base sm:text-lg', was: 'text-xs', badge: 'text-[10px] px-1.5 py-0.5' },
  lg: { price: 'text-3xl sm:text-4xl', was: 'text-base sm:text-lg', badge: 'text-xs px-2 py-1' },
};

// Online price, and when the admin set a higher "extra price": that crossed out
// plus the discount it makes.
export default function PriceTag({ product, size = 'sm', badge = true }) {
  const s = SIZES[size];
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`${s.price} font-black text-gray-900`}>{formatPrice(product.price)}</span>
      {product.extraPrice && (
        <>
          <del className={`${s.was} text-gray-400 font-medium`}>
            <span className="sr-only">Was </span>{formatPrice(product.extraPrice)}
          </del>
          {badge && (
            <span className={`${s.badge} rounded-md bg-green-100 text-green-800 font-bold whitespace-nowrap`}>
              {product.discountPercent}% OFF
            </span>
          )}
        </>
      )}
    </span>
  );
}
