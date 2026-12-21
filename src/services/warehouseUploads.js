import axios from 'axios';

// Phone uploads for the warehouse app (/warehouse_Uploads). The warehouse
// screen shows a QR code; this page reads it, and the backend
// (/api/warehouse-uploads) hands out signed upload URLs so files go straight
// to Supabase Storage.

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY;

const api = axios.create({ baseURL: `${BASE_URL}/api/warehouse-uploads` });
const data = (res) => res.data;

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // order-proofs bucket limit
const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // product-images bucket limit
const PHOTO_MAX_SIDE = 2000;

const TOKEN = /^[0-9a-f]{64}$/i;

/**
 * The token (and, when it says, the kind) out of whatever the QR holds:
 * "VIDEOUPLOAD:<token>", "PHOTOUPLOAD:<token>", or a website link with
 * ?code=<token> (/warehouse_Uploads, or the older /video-upload and
 * /photo-upload links). Null when it is none of these.
 */
export function parseUploadCode(text, kindHint = null) {
  const value = String(text || '').trim();
  let token = value;
  let kind = kindHint;

  const prefixed = /^(VIDEOUPLOAD|PHOTOUPLOAD):(.+)$/i.exec(value);
  if (prefixed) {
    kind = prefixed[1].toUpperCase() === 'VIDEOUPLOAD' ? 'video' : 'photo';
    token = prefixed[2].trim();
  } else if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      token = url.searchParams.get('code') || '';
      const asked = url.searchParams.get('kind');
      if (asked === 'video' || asked === 'photo') kind = asked;
      else if (/video-upload/i.test(url.pathname)) kind = 'video';
      else if (/photo-upload/i.test(url.pathname)) kind = 'photo';
    } catch {
      return null;
    }
  }

  return TOKEN.test(token) ? { token: token.toLowerCase(), kind: kind === 'video' || kind === 'photo' ? kind : null } : null;
}

const path = (token, rest = '') => `/${encodeURIComponent(token)}${rest}`;

/** { kind: 'video', trackingId, department, status, expiresAt, video } or { kind: 'photo', ... }. */
export const fetchUpload = (token, kind) =>
  api.get(path(token), { params: kind ? { kind } : {} }).then(data);

const requestUploadUrl = (token, contentType, replacing = false) =>
  api.post(path(token, '/upload-url'), { contentType, replacing }).then(data);

/** PUT a file to a Supabase signed upload URL, reporting progress 0..1. */
function putSigned(signedUrl, blob, contentType, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    xhr.setRequestHeader('content-type', contentType);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', 'max-age=3600');
    if (SUPABASE_ANON_KEY) {
      xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
      xhr.setRequestHeader('authorization', `Bearer ${SUPABASE_ANON_KEY}`);
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300
      ? resolve()
      : reject(new Error(xhr.status === 413 ? 'The file is too large.' : 'The upload failed. Check your connection and try again.')));
    xhr.onerror = () => reject(new Error('The upload failed. Check your connection and try again.'));
    xhr.send(blob);
  });
}

/** Uploads a file for a code and returns its storage path. */
async function uploadFile(token, blob, contentType, { replacing = false, onProgress } = {}) {
  const { path: storagePath, signedUrl } = await requestUploadUrl(token, contentType, replacing);
  await putSigned(signedUrl, blob, contentType, onProgress);
  return storagePath;
}

// --- Video -------------------------------------------------------------------

/** The browser sometimes leaves file.type empty; go by the extension then. */
export function videoType(file) {
  const type = (file.type || '').toLowerCase();
  if (type === 'video/mp4' || type === 'video/quicktime') return type;
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.mp4')) return 'video/mp4';
  if (name.endsWith('.mov') || name.endsWith('.qt')) return 'video/quicktime';
  return null;
}

export async function uploadVideo(token, file, onProgress) {
  const type = videoType(file);
  if (!type) throw new Error('Record or choose an MP4 or MOV video.');
  if (file.size > MAX_VIDEO_BYTES) throw new Error('This video is over 50 MB. Record a shorter one.');
  const storagePath = await uploadFile(token, file, type, { onProgress });
  return api.post(path(token, '/video'), { path: storagePath }).then(data);
}

// --- Photos ------------------------------------------------------------------

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => resolve({ img, url });
  img.onerror = () => {
    URL.revokeObjectURL(url);
    reject(new Error('This file is not a photo this phone can read.'));
  };
  img.src = url;
});

const toBlob = (canvas, quality) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

/**
 * Phone photos are large (and on iPhones often HEIC): redraw every photo as
 * a JPEG no bigger than 2000 px, under the 5 MB the bucket takes.
 */
export async function shrinkPhoto(file) {
  const { img, url } = await loadImage(file);
  try {
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; // transparent PNGs would turn black as JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await toBlob(canvas, quality);
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
    }
    throw new Error('This photo is too large even after shrinking it.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function addPhoto(token, file, onProgress) {
  const blob = await shrinkPhoto(file);
  const storagePath = await uploadFile(token, blob, 'image/jpeg', { onProgress });
  return api.post(path(token, '/photos'), { path: storagePath }).then(data);
}

export async function replacePhoto(token, oldPath, file, onProgress) {
  const blob = await shrinkPhoto(file);
  const newPath = await uploadFile(token, blob, 'image/jpeg', { replacing: true, onProgress });
  return api.post(path(token, '/photos/replace'), { oldPath, newPath }).then(data);
}

export const removePhoto = (token, photoPath) =>
  api.post(path(token, '/photos/remove'), { path: photoPath }).then(data);

export const setMainPhoto = (token, photoPath) =>
  api.put(path(token, '/photos/main'), { path: photoPath }).then(data);
