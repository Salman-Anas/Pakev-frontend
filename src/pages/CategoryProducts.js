import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ProductCard from '../components/ProductCard';
import { fetchCategoryProducts } from '../services/products';

export default function CategoryProducts() {
  const { categorySlug } = useParams();
  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchCategoryProducts(categorySlug)
      .then((result) => {
        if (!active) return;
        setCategory(result.category);
        setProducts(result.products);
      })
      .catch((error) => {
        console.error('Error fetching products:', error);
        if (active) setProducts([]);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [categorySlug]);

  const title = category?.label || (loading ? '' : 'Category not found');

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-8 sm:py-12">
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
            <Link to="/" className="hover:text-orange-500 transition">Home</Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">{title}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 min-h-[2.5rem]">{title}</h1>
          {category?.description && <p className="text-gray-600 mt-2 max-w-3xl">{category.description}</p>}
          {!loading && category && <p className="text-gray-500 mt-1">{products.length} {products.length === 1 ? 'product' : 'products'}</p>}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/4] bg-white rounded-2xl border border-gray-100 animate-pulse" />)}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <p className="text-gray-500 mb-4">{category ? 'No products in this category yet.' : 'This category is not on the website.'}</p>
            <Link to="/" className="text-orange-600 font-semibold hover:underline">Back to home</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        )}
      </main>
    </div>
  );
}
