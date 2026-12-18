import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { fetchWebsiteProduct, formatPrice, NO_IMAGE } from '../services/products';
import { useWebsiteSettings, whatsappLink } from '../services/website';
import { useCart } from '../context/CartContext';
import { apiErrorMessage } from '../services/account';
import QuantityInput from '../components/QuantityInput';
import PriceTag from '../components/PriceTag';
import ProductReviews from '../components/ProductReviews';

// Accepts youtube.com/watch?v=, youtu.be/, /shorts/ and /embed/ links.
const youtubeId = (url) => {
  const m = String(url || '').match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
};

export default function ProductDisplay() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [cartMessage, setCartMessage] = useState(null); // { type: 'error' | 'success', text }

  const { user, addToCart } = useCart();
  const { whatsappNumber } = useWebsiteSettings();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setLoading(true);
    setActiveImage(0);
    setQuantity(1);
    setCartMessage(null);
    fetchWebsiteProduct(id)
      .then(setProduct)
      .catch((error) => {
        console.error('Error fetching product details:', error);
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div></div>;

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 text-gray-900">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-20 text-center">
          <h2 className="text-2xl font-bold mb-4">Product Unavailable</h2>
          <p className="text-gray-500 mb-6">This product is currently not available or has been removed.</p>
          <Link to="/" className="text-orange-600 hover:underline">Return to Home</Link>
        </div>
      </div>
    );
  }

  const images = product.images.length ? product.images : [NO_IMAGE];
  const videoId = youtubeId(product.youtubeUrl);
  const askText = `Hi PAK EV, I have a question about: ${product.name} (${formatPrice(product.price)}).\n${window.location.href}`;
  const askLink = whatsappLink(whatsappNumber, askText);

  const handleAddToCart = async () => {
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setAdding(true);
    setCartMessage(null);
    try {
      await addToCart(product, quantity);
      setCartMessage({ type: 'success', text: `Added ${quantity} to your cart.` });
    } catch (error) {
      setCartMessage({ type: 'error', text: apiErrorMessage(error, 'Could not add to cart') });
    } finally {
      setAdding(false);
    }
  };

  const onGalleryScroll = (e) => {
    const el = e.currentTarget;
    setActiveImage(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
        <nav className="text-sm text-gray-500 mb-6 truncate">
          <Link to="/" className="hover:text-orange-500 transition">Home</Link>
          <span className="mx-2">/</span>
          {product.categoryPath && (
            <>
              <Link to={product.categoryPath} className="hover:text-orange-500 transition">{product.categoryLabel}</Link>
              <span className="mx-2">/</span>
            </>
          )}
          <span className="text-gray-900 font-medium">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 mb-12">
          {/* Gallery: swipe on phones, thumbnails everywhere */}
          <div className="space-y-3 min-w-0">
            <div className="relative bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
              <div
                className="flex overflow-x-auto snap-x snap-mandatory aspect-square"
                style={{ scrollbarWidth: 'none' }}
                onScroll={onGalleryScroll}
                id="product-gallery"
              >
                {images.map((src, i) => (
                  <img
                    key={src + i}
                    src={src}
                    alt={`${product.name} ${i + 1}`}
                    className="w-full h-full flex-none snap-center object-contain p-6"
                    onError={(e) => { e.target.src = NO_IMAGE; }}
                  />
                ))}
              </div>
              {images.length > 1 && (
                <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5">
                  {images.map((_, i) => (
                    <span key={i} className={`h-1.5 rounded-full transition-all ${i === activeImage ? 'w-5 bg-orange-500' : 'w-1.5 bg-gray-300'}`} />
                  ))}
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
                {images.map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('product-gallery');
                      el?.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' });
                      setActiveImage(i);
                    }}
                    className={`flex-none w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 overflow-hidden bg-white transition-all ${activeImage === i ? 'border-orange-500' : 'border-transparent hover:border-gray-300'}`}
                  >
                    <img src={src} alt={`View ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="min-w-0">
            <span className="text-orange-600 font-bold tracking-widest text-xs uppercase mb-2 block">{product.categoryLabel}</span>
            <h1 className="text-2xl sm:text-4xl font-bold text-gray-900 mb-4 leading-tight break-words">{product.name}</h1>

            <div className="mb-6 pb-6 border-b border-gray-200">
              <PriceTag product={product} size="lg" />
              {product.extraPrice && (
                <p className="text-sm text-green-700 font-semibold mt-1">You save {formatPrice(product.extraPrice - product.price)}</p>
              )}
            </div>

            {product.description && (
              <div className="mb-8">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">Description</h2>
                <div className="text-gray-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">{product.description}</div>
              </div>
            )}

            <div className="flex gap-3">
              <QuantityInput value={quantity} onChange={setQuantity} />
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={adding}
                className="flex-1 flex items-center justify-center gap-2 bg-black text-white font-bold py-4 rounded-xl shadow-lg hover:bg-orange-500 hover:text-black hover:-translate-y-0.5 transition disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-y-0 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                {adding ? 'Adding...' : 'Add to Cart'}
              </button>
            </div>

            {cartMessage && (
              <div className={`mt-3 p-3 rounded-lg text-sm flex items-center justify-between gap-3 ${cartMessage.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
                <span>{cartMessage.text}</span>
                {cartMessage.type === 'success' && <Link to="/cart" className="font-bold underline whitespace-nowrap">View cart</Link>}
              </div>
            )}

            <a
              href={askLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 w-full flex items-center justify-center gap-2 border border-gray-300 text-gray-800 font-semibold py-3 rounded-xl hover:border-green-600 hover:text-green-700 transition"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>
              Ask about this on WhatsApp
            </a>

            {product.youtubeUrl && (
              <div className="mt-8">
                <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">Product video</h2>
                {videoId ? (
                  <div className="aspect-video rounded-2xl overflow-hidden bg-black shadow-sm">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                      title={`${product.name} video`}
                      className="w-full h-full"
                      loading="lazy"
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : null}
                <a
                  href={product.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 text-red-600 font-semibold hover:text-red-700 text-sm"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z" /></svg>
                  Watch on YouTube
                </a>
              </div>
            )}
          </div>
        </div>

        <ProductReviews productId={product.id} />
      </main>
    </div>
  );
}
