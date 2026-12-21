import { supabase } from '../lib/supabase';
import { isMissingTable, websiteContentUrl } from './website';

// Products live in the shared Supabase `products` table (the warehouse and
// admin apps manage them). The website only shows the ones whose
// is_available_on_website is on.

const BASE_COLUMNS = 'id, name, category, online_price, image_path, extra_image_paths';
// description, youtube_url: client/067. extra_price, youtube_link: Admin_Desktop/065
// (the admin app writes youtube_link; youtube_url is the website's older column).
const EXTRA_COLUMNS = 'description, youtube_url, youtube_link, extra_price';
// website_category_id: Admin_Desktop/078.
const CATEGORY_COLUMN = 'website_category_id';

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL;

// Shown when a product has no photo yet.
export const NO_IMAGE = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><path d='M30 66l14-18 10 12 8-9 12 15z' fill='%23d1d5db'/><circle cx='64' cy='38' r='6' fill='%23d1d5db'/></svg>";

export const productImageUrl = (path) =>
  path ? `${SUPABASE_URL}/storage/v1/object/public/product-images/${path}` : null;

export const categorySlug = (name) => String(name || '').toLowerCase().trim().replace(/\s+/g, '-');

export const categoryLabel = (name) =>
  String(name || 'Other').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// The admin's crossed-out "was" price; only meaningful when above the price charged.
const pricing = (row) => {
  const price = Number(row.online_price) || 0;
  const extra = Number(row.extra_price) || 0;
  const hasExtra = extra > price;
  return {
    price,
    extraPrice: hasExtra ? extra : null,
    discountPercent: hasExtra ? Math.round(((extra - price) / extra) * 100) : 0,
  };
};

// Only web links; anything else (javascript:, data:) must never reach an href.
const webUrl = (value) => {
  const url = String(value || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
};

export const toProduct = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  categoryLabel: categoryLabel(row.category),
  categoryPath: `/category/${categorySlug(row.category)}`,
  websiteCategoryId: row.website_category_id || null,
  ...pricing(row),
  image: productImageUrl(row.image_path),
  images: [row.image_path, ...(row.extra_image_paths || [])].filter(Boolean).map(productImageUrl),
  description: row.description || '',
  youtubeUrl: webUrl(row.youtube_link || row.youtube_url),
});

// Builds and runs a products query. Columns from migrations that have not
// been run yet do not exist (42703), so it retries with fewer of them.
const COLUMN_SETS = [
  `${BASE_COLUMNS}, ${EXTRA_COLUMNS}, ${CATEGORY_COLUMN}`,
  `${BASE_COLUMNS}, ${EXTRA_COLUMNS}`,
  BASE_COLUMNS,
];

async function selectProducts(build) {
  if (!supabase) throw new Error('Supabase is not configured');
  let data;
  let error;
  for (const columns of COLUMN_SETS) {
    ({ data, error } = await build(supabase.from('products').select(columns)));
    if (error?.code !== '42703') break;
  }
  if (error) throw new Error(error.message);
  return data;
}

const live = (q) => q.eq('is_available_on_website', true);

export async function fetchWebsiteProducts({ category, websiteCategoryId, search } = {}) {
  const rows = await selectProducts((q) => {
    let query = live(q).order('name');
    if (category) query = query.eq('category', category);
    if (websiteCategoryId) query = query.eq(CATEGORY_COLUMN, websiteCategoryId);
    if (search) query = query.ilike('name', `%${search.replace(/[%_,()]/g, ' ').trim()}%`);
    return query;
  });
  return withCategories(rows.map(toProduct));
}

// Labels products with their website category once 078 has been run.
async function withCategories(products) {
  const categories = await fetchWebsiteCategories().catch(() => null);
  return categories ? products.map((p) => withWebsiteCategory(p, categories)) : products;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchWebsiteProduct(id) {
  if (!UUID.test(id || '')) return null; // e.g. an old MongoDB product link
  const rows = await selectProducts((q) => live(q).eq('id', id).limit(1));
  if (!rows[0]) return null;
  const [product] = await withCategories([toProduct(rows[0])]);
  return product;
}

// The website categories (Admin_Desktop/078) that are visible, in their
// order: { id, name, label, slug, description, image, inNavbar, isMoving }. Null when
// 078 has not been run, so callers fall back to grouping by products.category.
let categoriesPromise = null;

export function fetchWebsiteCategories() {
  if (!categoriesPromise) {
    categoriesPromise = (async () => {
      if (!supabase) throw new Error('Supabase is not configured');
      const select = (columns) => supabase
        .from('website_categories')
        .select(columns)
        .eq('is_visible', true)
        .order('sort_order')
        .order('name');
      // is_moving: Admin_Desktop/090; without it nothing moves.
      let { data, error } = await select('id, name, slug, description, image_path, sort_order, in_navbar, is_moving');
      if (error?.code === '42703') ({ data, error } = await select('id, name, slug, description, image_path, sort_order, in_navbar'));
      if (error) {
        if (isMissingTable(error)) return null;
        throw new Error(error.message);
      }
      return data.map((c) => ({
        id: c.id,
        name: c.name,
        label: c.name,
        slug: c.slug,
        description: c.description || '',
        image: websiteContentUrl(c.image_path),
        inNavbar: c.in_navbar,
        isMoving: Boolean(c.is_moving),
      }));
    })();
    categoriesPromise.catch(() => { categoriesPromise = null; });
  }
  return categoriesPromise;
}

// Shows the product under its website category; one in no (visible)
// category gets no category link.
const withWebsiteCategory = (product, categories) => {
  const cat = categories.find((c) => c.id === product.websiteCategoryId);
  return { ...product, categoryLabel: cat ? cat.label : '', categoryPath: cat ? `/category/${cat.slug}` : null };
};

// Categories that have at least one product on the website, with their
// products, in the order the admin set (website categories), or by name when
// the website still groups by products.category.
export async function fetchCategoriesWithProducts() {
  const [products, categories] = await Promise.all([fetchWebsiteProducts(), fetchWebsiteCategories().catch(() => null)]);

  if (categories) {
    const groups = categories.map((c) => ({ ...c, products: [] }));
    const byId = new Map(groups.map((g) => [g.id, g]));
    products.forEach((p) => {
      const group = byId.get(p.websiteCategoryId);
      if (group) group.products.push(p);
    });
    return groups.filter((g) => g.products.length > 0);
  }

  const groups = new Map();
  products.forEach((p) => {
    const key = p.category || 'other';
    if (!groups.has(key)) groups.set(key, { name: key, label: p.categoryLabel, slug: categorySlug(key), description: '', image: null, inNavbar: true, isMoving: false, products: [] });
    groups.get(key).products.push(p);
  });
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}

// One category page (/category/:slug): { category, products }, category null
// when there is no such visible category.
export async function fetchCategoryProducts(slug) {
  const categories = await fetchWebsiteCategories().catch(() => null);
  if (categories) {
    const category = categories.find((c) => c.slug === slug);
    if (!category) return { category: null, products: [] };
    const products = await fetchWebsiteProducts({ websiteCategoryId: category.id });
    return { category, products };
  }

  // Before 078 the slug is the products.category value (battery, general).
  const name = String(slug || '').replace(/-/g, ' ');
  const products = await fetchWebsiteProducts({ category: name });
  return { category: { name, label: categoryLabel(name), slug, description: '', image: null }, products };
}

export const formatPrice = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
