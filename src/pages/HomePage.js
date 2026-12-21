import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ProductCard from '../components/ProductCard';
import { fetchCategoriesWithProducts, fetchWebsiteCategories } from '../services/products';
import { fetchWebsiteBanners, useWebsiteSettings, whatsappLink } from '../services/website';

const CONTACT_ICONS = {
  phone: 'M6.62 10.79a15.15 15.15 0 006.59 6.59l2.2-2.2a1 1 0 011.11-.27c1.12.45 2.33.69 3.58.69a1 1 0 011 1V20a1 1 0 01-1 1A15 15 0 013 6a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.24 2.46.69 3.58a1 1 0 01-.27 1.11z',
  address: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-3.13-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z',
  email: 'M20 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
};

// `setting`: the website_settings link it shows (null = the WhatsApp number).
const SOCIAL_LINKS = [
  { 
    name: 'WhatsApp Channel', 
    setting: null, 
    icon: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z', 
    hover: 'hover:text-green-600' 
  },
  { 
    name: 'Instagram', 
    setting: 'instagramUrl', 
    icon: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z', 
    hover: 'hover:text-pink-600' 
  },
  { 
    name: 'YouTube', 
    setting: 'youtubeUrl', 
    icon: 'M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z', 
    hover: 'hover:text-red-600' 
  },
  { 
    name: 'TikTok', 
    setting: 'tiktokUrl', 
    icon: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.35-1.17 1.09-1.07 1.93.03.58.01 1.16.44 1.54.48.42 1.3.31 1.8.02.57-.33 1.01-.9 1.09-1.51.13-1.04.09-2.09.09-3.13.01-4.31-.02-8.62.01-12.93.04.03.09.06.13.09h-.16z', 
    hover: 'hover:text-black' 
  },
  { 
    name: 'Facebook', 
    setting: 'facebookUrl', 
    icon: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z', 
    hover: 'hover:text-blue-600' 
  }
];

const stats = [
  { label: 'EV Kits Delivered', value: '1.2K+' },
  { label: 'Cities Covered', value: '20+' },
  { label: 'Customer Satisfaction', value: '4.9/5' },
];

// A category the admin set to "moving" (Admin_Desktop/090): its products
// scroll by on their own, marquee style. Hovering or touching pauses it; with
// "reduce motion" on it is an ordinary scrollable row.
function MovingProducts({ products }) {
  // Enough copies to fill a wide screen, then the whole run twice so the
  // animation can loop from the halfway point without a jump.
  const copies = Math.max(1, Math.ceil(8 / products.length));
  const run = Array.from({ length: copies }, () => products).flat();
  const seconds = Math.max(20, run.length * 5);

  return (
    <div className="marquee -mx-4 pb-4" style={{ '--marquee-duration': `${seconds}s` }}>
      <div className="marquee-track">
        {[0, 1].map((half) => (
          <div key={half} className="flex">
            {run.map((product, i) => {
              // Repeats are for the eye only: out of the tab order and screen readers.
              const copy = half === 1 || i >= products.length;
              return (
                <div
                  key={`${product.id}-${i}`}
                  className={`pl-3 sm:pl-5 first:pl-4 ${copy ? 'marquee-copy' : ''}`}
                  inert={copy || undefined}
                  aria-hidden={copy || undefined}
                >
                  <ProductCard product={product} compact />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function HomePage() {
  const [banners, setBanners] = useState({});
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bannersLoading, setBannersLoading] = useState(true);
  const settings = useWebsiteSettings();

  useEffect(() => {
    // Products and their categories come from Supabase.
    fetchCategoriesWithProducts()
      .then(setCategories)
      .catch((error) => console.error('Failed to load products', error))
      .finally(() => setLoading(false));

    // Banners: website_banners (Admin_Desktop/078); the page works without them.
    fetchWebsiteCategories()
      .catch(() => null)
      .then(fetchWebsiteBanners)
      .then(setBanners)
      .catch((error) => {
        console.error('Failed to load banners', error);
        setBanners({});
      })
      .finally(() => setBannersLoading(false));
  }, []);

  const contactInfo = [
    { name: 'Call', value: settings.contactPhone, icon: CONTACT_ICONS.phone },
    { name: 'Email', value: settings.contactEmail, icon: CONTACT_ICONS.email },
    { name: 'Address', value: settings.address, icon: CONTACT_ICONS.address },
  ].filter((item) => item.value);

  const socialLinks = SOCIAL_LINKS
    .map((social) => ({ ...social, url: social.setting ? settings[social.setting] : whatsappLink(settings.whatsappNumber) }))
    .filter((social) => social.url);

  const BannerBox = ({ slot, fallbackColor, className }) => {
    const banner = banners[slot];
    const imgUrl = banner?.image;
    const link = banner?.link;

    const sharedClasses = `relative overflow-hidden rounded-2xl group block ${className} ${!imgUrl ? fallbackColor : ''} ${!link ? 'cursor-default' : ''}`;

    const bannerContent = (
      <>
        {imgUrl ? (
          <img src={imgUrl} alt={banner.title || 'Promo'} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center opacity-20">
            <span className="text-white font-bold text-xl uppercase tracking-widest">Coming Soon</span>
          </div>
        )}
        {link && (
          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        )}
      </>
    );

    if (link?.href) {
      return (
        <a href={link.href} target="_blank" rel="noopener noreferrer" className={sharedClasses} aria-label={banner.title || undefined}>{bannerContent}</a>
      );
    }
    if (link?.to) {
      return <Link to={link.to} className={sharedClasses} aria-label={banner.title || undefined}>{bannerContent}</Link>;
    }
    return <div className={sharedClasses}>{bannerContent}</div>;
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar />

      <section className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        {bannersLoading ? (
          <div className="h-[500px] bg-gray-200 rounded-3xl animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-auto md:h-[550px]">
            <BannerBox slot="main" fallbackColor="bg-gray-800" className="h-64 md:h-full shadow-lg" />
            <div className="grid grid-cols-2 gap-4 h-auto md:h-full">
              <BannerBox slot="side1" fallbackColor="bg-orange-900" className="h-32 md:h-auto shadow-md" />
              <BannerBox slot="side2" fallbackColor="bg-blue-900" className="h-32 md:h-auto shadow-md" />
              <BannerBox slot="side3" fallbackColor="bg-green-900" className="h-32 md:h-auto shadow-md" />
              <BannerBox slot="side4" fallbackColor="bg-purple-900" className="h-32 md:h-auto shadow-md" />
            </div>
          </div>
        )}
      </section>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <section className="grid grid-cols-3 gap-2 md:gap-4 mb-12 md:mb-16">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl md:rounded-2xl shadow-sm border border-gray-100 p-3 md:p-6 flex flex-col items-center justify-center text-center">
              <p className="text-xl md:text-3xl font-bold text-gray-900">{stat.value}</p>
              <p className="mt-1 md:mt-2 text-[10px] md:text-xs uppercase tracking-widest text-gray-500 font-semibold leading-tight">{stat.label}</p>
            </div>
          ))}
        </section>

        {loading ? (
          <div className="space-y-8">{[1, 2].map(i => <div key={i} className="h-64 bg-gray-100 rounded-xl animate-pulse" />)}</div>
        ) : categories.length === 0 ? (
          <div className="text-center py-16 text-gray-400"><p>No products on the website yet.</p></div>
        ) : (
          <>
            <section className="mb-12">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4">Shop by category</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                {categories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/category/${cat.slug}`}
                    className="group relative overflow-hidden bg-black text-white rounded-2xl p-4 sm:p-6 h-28 sm:h-36 flex flex-col justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
                  >
                    {cat.image && <img src={cat.image} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />}
                    <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-orange-500 rounded-full blur-2xl opacity-30 group-hover:opacity-60 transition-opacity" />
                    <span className="relative text-lg sm:text-2xl font-black">{cat.label}</span>
                    <span className="relative text-xs sm:text-sm text-gray-300 flex items-center gap-1">
                      {cat.products.length} {cat.products.length === 1 ? 'product' : 'products'}
                      <svg className="w-4 h-4 text-orange-500 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {categories.map((cat) => (
              <section key={cat.slug} className="mb-12">
                <div className="flex items-center justify-between mb-4 px-1">
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{cat.label}</h2>
                  <Link to={`/category/${cat.slug}`} className="flex items-center text-orange-600 font-semibold hover:text-orange-700 text-sm sm:text-base">
                    <span className="mr-1">See all</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </Link>
                </div>
                {cat.isMoving ? (
                  <MovingProducts products={cat.products.slice(0, 12)} />
                ) : (
                  <div className="-mx-4 px-4 flex gap-3 sm:gap-5 overflow-x-auto pb-4 snap-x" style={{ scrollbarWidth: 'none' }}>
                    {cat.products.slice(0, 12).map((product) => (
                      <div key={product.id} className="snap-start"><ProductCard product={product} compact /></div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </>
        )}

        <footer className="mt-20 border-t border-gray-100 bg-white pt-20 pb-10 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-orange-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                    <span className="text-2xl font-black">P</span>
                  </div>
                  <span className="text-2xl font-black tracking-tighter text-gray-900 uppercase">PAK EV</span>
                </div>
                <p className="text-gray-500 text-sm leading-relaxed max-w-xs">
                  We are a proud Pakistani brand dedicated to the EV sector under the leadership of our CEO,<b> Muhammad Haroon.</b>
                </p>
                {settings.address && <p className="text-gray-500 text-sm">Address: {settings.address}</p>}
              </div>

              <div>
                <h4 className="text-xs font-bold text-orange-600 uppercase tracking-widest mb-8">Quick Links</h4>
                <ul className="space-y-4">
                  {['About Us', 'Branches', 'EV Calculator', 'Load Calculator'].map((label) => (
                    <li key={label}>
                      <Link to={`/${label.toLowerCase().replace(/\s+/g, '-')}`} className="text-gray-600 hover:text-orange-600 font-medium transition-colors text-sm flex items-center gap-2 group">
                        <span className="w-1.5 h-1.5 rounded-full bg-transparent group-hover:bg-orange-600"></span>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-bold text-orange-600 uppercase tracking-widest mb-8">Connect With Us</h4>
                <div className="space-y-4 mb-8">
                  {contactInfo.map((item) => (
                    <div key={item.name} className="flex items-center gap-4 group cursor-pointer">
                      <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-orange-600 group-hover:text-white transition-all">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d={item.icon} /></svg>
                      </div>
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase font-bold tracking-tighter leading-none mb-1">{item.name}</p>
                        <p className="text-sm text-gray-700 font-semibold group-hover:text-orange-600 transition-colors">{item.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3">
                  {socialLinks.map((social) => (
                    <a key={social.name} href={social.url} target="_blank" rel="noopener noreferrer" className={`w-11 h-11 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 transition-all hover:text-white hover:scale-110 hover:shadow-lg ${social.hover}`}>
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5"><path d={social.icon} /></svg>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-20 pt-8 border-t border-gray-50 flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-xs text-gray-400 font-medium italic">Made with Pride in Pakistan 🇵🇰</p>
              <p className="text-xs text-gray-400">© {new Date().getFullYear()} PAK EV. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default HomePage;