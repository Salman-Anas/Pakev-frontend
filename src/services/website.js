import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Website content the admin desktop app manages (Admin_Desktop/078):
// website_settings (one row) and website_banners. Both are readable with the
// app key. Until 078 is run the tables do not exist and the website keeps the
// values it had hard-coded.

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL;

// PGRST205: table not in the schema cache, 42P01: table does not exist.
export const isMissingTable = (error) => ['PGRST205', '42P01'].includes(error?.code);

export const websiteContentUrl = (path) =>
  path ? `${SUPABASE_URL}/storage/v1/object/public/website-content/${path}` : null;

export const DEFAULT_SETTINGS = {
  whatsappNumber: '923070035533',
  contactPhone: '+923070035533',
  contactEmail: '',
  address: 'Back of ZTBL head rajkan, yazman, bahawalpur',
  noticeText: '',
  noticeActive: false,
  facebookUrl: 'https://www.facebook.com/share/1H1t8S5GW6/',
  instagramUrl: 'https://www.instagram.com/pakev_official',
  tiktokUrl: 'https://www.tiktok.com/@pak.ev8',
  youtubeUrl: 'http://www.youtube.com/@PAKEVOfficial',
};

// Once the row exists it decides: an empty social link or email is hidden.
// The WhatsApp number, phone and address keep the old values when empty,
// since the pages that show them have nothing else to fall back on.
const toSettings = (row) => ({
  whatsappNumber: (row.whatsapp_number || '').replace(/\D/g, '') || DEFAULT_SETTINGS.whatsappNumber,
  contactPhone: row.contact_phone || DEFAULT_SETTINGS.contactPhone,
  contactEmail: row.contact_email || '',
  address: row.address || DEFAULT_SETTINGS.address,
  noticeText: row.notice_text || '',
  noticeActive: Boolean(row.notice_active && row.notice_text),
  facebookUrl: row.facebook_url || '',
  instagramUrl: row.instagram_url || '',
  tiktokUrl: row.tiktok_url || '',
  youtubeUrl: row.youtube_url || '',
});

let settingsPromise = null;

// Loaded once per visit; every page shares it.
export function fetchWebsiteSettings() {
  if (!settingsPromise) {
    settingsPromise = (async () => {
      if (!supabase) return DEFAULT_SETTINGS;
      const { data, error } = await supabase.from('website_settings').select('*').eq('id', 1).maybeSingle();
      if (error) {
        if (!isMissingTable(error)) console.error('Failed to load website settings', error);
        return DEFAULT_SETTINGS;
      }
      return data ? toSettings(data) : DEFAULT_SETTINGS;
    })().catch((error) => {
      console.error('Failed to load website settings', error);
      settingsPromise = null; // try again on the next page
      return DEFAULT_SETTINGS;
    });
  }
  return settingsPromise;
}

export function useWebsiteSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  useEffect(() => {
    let active = true;
    fetchWebsiteSettings().then((s) => active && setSettings(s));
    return () => { active = false; };
  }, []);
  return settings;
}

export const whatsappLink = (number, text) =>
  `https://wa.me/${String(number || '').replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// The active home page banners by slot (main, side1 .. side4). Each gets
// `image` (public URL) and `link`: null, { to } for a page on the site, or
// { href } for another site. A category or product that no longer exists,
// or a hidden category, leaves the banner with no link.
export async function fetchWebsiteBanners(categories) {
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('website_banners')
    .select('slot, image_path, title, link_type, link_category_id, link_product_id, link_url')
    .eq('is_active', true);
  if (error) {
    if (isMissingTable(error)) return {};
    throw new Error(error.message);
  }

  const slugById = new Map((categories || []).map((c) => [c.id, c.slug]));
  const linkFor = (b) => {
    if (b.link_type === 'category') {
      const slug = slugById.get(b.link_category_id);
      return slug ? { to: `/category/${slug}` } : null;
    }
    if (b.link_type === 'product') return b.link_product_id ? { to: `/product/${b.link_product_id}` } : null;
    if (b.link_type === 'url') {
      const url = (b.link_url || '').trim();
      if (url.startsWith('/') && !url.startsWith('//')) return { to: url };
      if (/^https?:\/\//i.test(url)) return { href: url };
    }
    return null;
  };

  return Object.fromEntries(data.map((b) => [b.slot, {
    image: websiteContentUrl(b.image_path),
    title: b.title || '',
    link: linkFor(b),
  }]));
}
