import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { fetchProductReviews, fetchMyReview, saveMyReview, apiErrorMessage } from '../services/account';
import { formatDate } from '../services/orderStatus';

const MAX_COMMENT = 1000;
const STAR_PATH = 'M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z';

function Stars({ value, size = 'w-4 h-4' }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 20 20" className={`${size} ${n <= Math.round(value) ? 'text-orange-500' : 'text-gray-300'}`} fill="currentColor" aria-hidden="true">
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  );
}

function StarPicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Your rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          onClick={() => onChange(n)}
          className="p-0.5 rounded focus:outline-none focus:ring-2 focus:ring-orange-500"
        >
          <svg viewBox="0 0 20 20" className={`w-8 h-8 ${n <= value ? 'text-orange-500' : 'text-gray-300 hover:text-orange-300'}`} fill="currentColor" aria-hidden="true">
            <path d={STAR_PATH} />
          </svg>
        </button>
      ))}
    </div>
  );
}

// Reviews under a product. Anyone can read them; a customer who has received
// the product on a website order can write (and later edit) one.
export default function ProductReviews({ productId }) {
  const { user } = useCart();
  const token = user?.token;
  const location = useLocation();
  const sectionRef = useRef(null);

  const [summary, setSummary] = useState({ average: 0, count: 0, reviews: [] });
  const [loading, setLoading] = useState(true);
  const [mine, setMine] = useState({ canReview: false, review: null });
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }

  const loadReviews = useCallback(() => fetchProductReviews(productId)
    .then(setSummary)
    .catch((error) => console.error('Failed to load reviews', error)), [productId]);

  useEffect(() => {
    setLoading(true);
    loadReviews().finally(() => setLoading(false));
  }, [loadReviews]);

  useEffect(() => {
    setMine({ canReview: false, review: null });
    setEditing(false);
    if (!token) return;
    fetchMyReview(token, productId)
      .then((data) => {
        setMine(data);
        setRating(data.review?.rating || 0);
        setComment(data.review?.comment || '');
      })
      .catch(() => {});
  }, [token, productId]);

  // "Write a review" links from order tracking land on #reviews.
  useEffect(() => {
    if (location.hash === '#reviews' && !loading) {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, loading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setMessage({ type: 'error', text: 'Choose a star rating.' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const saved = await saveMyReview(token, productId, rating, comment.trim());
      setMine(saved);
      setEditing(false);
      setMessage({ type: 'success', text: 'Thank you! Your review has been posted.' });
      loadReviews();
    } catch (error) {
      setMessage({ type: 'error', text: apiErrorMessage(error, 'Could not save your review') });
    } finally {
      setSaving(false);
    }
  };

  const showForm = mine.canReview && (editing || !mine.review);

  return (
    <section id="reviews" ref={sectionRef} className="border-t border-gray-200 pt-10 scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Customer Reviews</h2>
          {summary.count > 0 && (
            <div className="flex items-center gap-2 mt-1">
              <Stars value={summary.average} size="w-5 h-5" />
              <span className="font-bold">{summary.average.toFixed(1)}</span>
              <span className="text-sm text-gray-500">({summary.count} review{summary.count === 1 ? '' : 's'})</span>
            </div>
          )}
        </div>
        {mine.canReview && mine.review && !editing && (
          <button type="button" onClick={() => { setEditing(true); setMessage(null); }} className="text-sm font-bold text-orange-600 hover:underline">
            Edit your review
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-gray-100 rounded-2xl p-5 mb-8 shadow-sm space-y-4">
          <p className="font-bold">{mine.review ? 'Edit your review' : 'You received this product. How was it?'}</p>
          <StarPicker value={rating} onChange={setRating} />
          <div>
            <label htmlFor="review-comment" className="block text-sm font-semibold text-gray-700 mb-1">Your review <span className="text-gray-400 font-normal">(optional)</span></label>
            <textarea
              id="review-comment"
              rows="4"
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, MAX_COMMENT))}
              placeholder="What did you like or dislike?"
              className="w-full p-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-orange-500"
            />
            <p className="text-xs text-gray-400 text-right">{comment.length}/{MAX_COMMENT}</p>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="px-6 py-3 bg-black text-white font-bold rounded-xl hover:bg-orange-600 transition disabled:opacity-50">
              {saving ? 'Posting...' : mine.review ? 'Save review' : 'Post review'}
            </button>
            {editing && (
              <button type="button" onClick={() => { setEditing(false); setRating(mine.review.rating); setComment(mine.review.comment); }} className="px-6 py-3 border border-gray-300 font-bold rounded-xl hover:bg-gray-50">
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {message && (
        <div className={`mb-6 p-3 rounded-lg text-sm ${message.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>{message.text}</div>
      )}

      {loading ? (
        <p className="text-gray-400">Loading reviews...</p>
      ) : summary.reviews.length === 0 ? (
        <p className="text-gray-400 italic">No reviews yet.{!mine.canReview ? ' Customers can review this product once they have received it.' : ''}</p>
      ) : (
        <ul className="space-y-4">
          {summary.reviews.map((review) => (
            <li key={review.id} className="bg-white border border-gray-100 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-sm" aria-hidden="true">
                    {review.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-semibold">{review.name}</span>
                  <span className="text-xs text-green-700 bg-green-50 px-2 py-0.5 rounded-full">Verified buyer</span>
                </div>
                <span className="text-xs text-gray-400">{formatDate(review.createdAt)}{review.edited ? ' · edited' : ''}</span>
              </div>
              <Stars value={review.rating} />
              {review.comment && <p className="mt-2 text-gray-700 whitespace-pre-line break-words">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
