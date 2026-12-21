import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import QrScannerPanel from '../components/QrScannerPanel';
import { apiErrorMessage } from '../services/account';
import {
  parseUploadCode,
  fetchUpload,
  uploadVideo,
  addPhoto,
  replacePhoto,
  removePhoto,
  setMainPhoto,
} from '../services/warehouseUploads';

// /warehouse_Uploads: a phone scans the QR code the warehouse app shows
// (counting video for an order, or product photos), takes or picks the
// files, and can see and change what it uploaded while the code is live.
// The older links /video-upload and /photo-upload open this page too.

const ROUTE = '/warehouse_Uploads';

const errorText = (error, fallback) => apiErrorMessage(error, error?.message || fallback);

const useCountdown = (expiresAt) => {
  const [left, setLeft] = useState(null);
  useEffect(() => {
    if (!expiresAt) return undefined;
    const tick = () => setLeft(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return left;
};

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

function Header({ eyebrow, title, subtitle, expiresAt, live }) {
  const left = useCountdown(expiresAt);
  return (
    <div className="bg-black text-white rounded-3xl p-5 sm:p-6 relative overflow-hidden mb-5">
      <div className="absolute -top-20 -right-20 w-56 h-56 bg-orange-500 rounded-full blur-3xl opacity-25 pointer-events-none" />
      <p className="relative text-[11px] font-bold uppercase tracking-widest text-orange-400">{eyebrow}</p>
      <h1 className="relative text-2xl sm:text-3xl font-black mt-1 break-words">{title}</h1>
      {subtitle && <p className="relative text-sm text-gray-300 mt-1">{subtitle}</p>}
      {live && left != null && (
        <p className={`relative mt-3 inline-flex items-center gap-2 text-xs font-bold px-3 py-1 rounded-full ${left < 5 * 60000 ? 'bg-orange-500 text-white' : 'bg-white/10 text-gray-200'}`}>
          Code valid for {clock(left)}
        </p>
      )}
    </div>
  );
}

function Notice({ tone = 'info', children }) {
  const tones = {
    info: 'bg-gray-50 border-gray-200 text-gray-700',
    ok: 'bg-green-50 border-green-100 text-green-800',
    warn: 'bg-yellow-50 border-yellow-100 text-yellow-900',
    error: 'bg-red-50 border-red-100 text-red-700',
  };
  return <div className={`border rounded-2xl p-4 text-sm ${tones[tone]}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}

function Progress({ label, value }) {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-4">
      <div className="flex justify-between text-sm font-semibold mb-2">
        <span>{label}</span>
        {value != null && <span className="text-orange-600">{Math.round(value * 100)}%</span>}
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full bg-orange-500 transition-all" style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
      </div>
    </div>
  );
}

/** A camera button and a gallery button sharing one look. */
function PickButtons({ accept, cameraLabel, galleryLabel, multiple = false, disabled, onFiles }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const take = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (files.length) onFiles(files);
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        disabled={disabled}
        onClick={() => camera.current?.click()}
        className="flex flex-col items-center justify-center gap-2 py-5 rounded-2xl bg-orange-500 text-white font-bold hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed transition"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.66-.9l.82-1.2A2 2 0 0110.07 4h3.86a2 2 0 011.66.9l.82 1.2a2 2 0 001.66.9H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        <span className="text-sm">{cameraLabel}</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => gallery.current?.click()}
        className="flex flex-col items-center justify-center gap-2 py-5 rounded-2xl bg-black text-white font-bold hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.59-4.59a2 2 0 012.82 0L16 16m-2-2l1.59-1.59a2 2 0 012.82 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
        <span className="text-sm">{galleryLabel}</span>
      </button>
      <input ref={camera} type="file" accept={accept} capture="environment" className="hidden" onChange={take} />
      <input ref={gallery} type="file" accept={accept} multiple={multiple} className="hidden" onChange={take} />
    </div>
  );
}

// --- Counting video -------------------------------------------------------------

function VideoUpload({ token, info, onChange, onReload }) {
  const [busy, setBusy] = useState(null); // progress 0..1 while uploading
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const live = info.status === 'waiting' || info.status === 'uploaded';
  const department = info.department.charAt(0).toUpperCase() + info.department.slice(1);

  const upload = async ([file]) => {
    setError('');
    setDone(false);
    setBusy(0);
    try {
      onChange(await uploadVideo(token, file, setBusy));
      setDone(true);
    } catch (err) {
      setError(errorText(err, 'The video could not be uploaded.'));
      onReload();
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Header
        eyebrow={`${department} counting video`}
        title={info.trackingId}
        subtitle="Film the items being counted, or pick the video from the gallery."
        expiresAt={info.expiresAt}
        live={live}
      />
      <div className="space-y-4">
        {info.status === 'expired' && <Notice tone="warn">This code has expired. Ask for a new QR code on the warehouse screen.</Notice>}
        {info.status === 'closed' && <Notice tone="info">The warehouse screen has closed this code, so the video can no longer be changed here.</Notice>}
        {info.status === 'done' && <Notice tone="info">This order has moved on from the {info.department}, so its video can no longer be changed.</Notice>}
        {done && <Notice tone="ok">Video received. The warehouse screen picks it up by itself.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}

        {info.video && (
          <div className="bg-white border border-gray-100 rounded-2xl p-3">
            <p className="text-sm font-bold mb-2 px-1">Uploaded video</p>
            {info.video.url
              ? <video key={info.video.path} src={info.video.url} controls playsInline preload="metadata" className="w-full rounded-xl bg-black max-h-[50vh]" />
              : <p className="text-sm text-gray-500 px-1">A video has been uploaded.</p>}
          </div>
        )}

        {busy != null ? (
          <Progress label="Uploading video…" value={busy} />
        ) : live && (
          <>
            {info.video && <p className="text-sm text-gray-600 px-1">Not right? Upload another one and it replaces this video, as long as the warehouse screen still shows the code.</p>}
            <PickButtons
              accept="video/mp4,video/quicktime,video/*"
              cameraLabel={info.video ? 'Record again' : 'Record video'}
              galleryLabel={info.video ? 'Choose another' : 'From gallery'}
              onFiles={upload}
            />
            <p className="text-xs text-gray-400 px-1">MP4 or MOV, up to 50 MB.</p>
          </>
        )}
      </div>
    </>
  );
}

// --- Product photos -------------------------------------------------------------

function PhotoTile({ photo, isMain, disabled, onMain, onReplace, onRemove }) {
  const replaceRef = useRef(null);
  return (
    <div className={`bg-white rounded-2xl overflow-hidden border-2 ${isMain ? 'border-orange-500' : 'border-gray-100'}`}>
      <div className="relative aspect-square bg-gray-50">
        <img src={photo.url} alt="" className="w-full h-full object-contain" />
        {isMain && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-orange-500 text-white text-[11px] font-bold">Main photo</span>
        )}
      </div>
      <div className="grid grid-cols-3 divide-x divide-gray-100 border-t border-gray-100 text-xs font-semibold">
        <button type="button" disabled={disabled || isMain} onClick={onMain} className="py-2.5 hover:bg-orange-50 hover:text-orange-700 disabled:text-gray-300 disabled:hover:bg-transparent">
          {isMain ? 'Main' : 'Set main'}
        </button>
        <button type="button" disabled={disabled} onClick={() => replaceRef.current?.click()} className="py-2.5 hover:bg-gray-50 disabled:text-gray-300">
          Replace
        </button>
        <button type="button" disabled={disabled} onClick={onRemove} className="py-2.5 text-red-600 hover:bg-red-50 disabled:text-gray-300">
          Remove
        </button>
      </div>
      <input
        ref={replaceRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onReplace(file);
        }}
      />
    </div>
  );
}

function PhotoUpload({ token, info, onChange, onReload }) {
  const [busy, setBusy] = useState(null); // { label, value }
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const live = info.status === 'waiting' || info.status === 'full';
  const room = info.remaining;

  const run = async (label, fn) => {
    setError('');
    setNotice('');
    setBusy({ label, value: null });
    try {
      await fn();
    } catch (err) {
      setError(errorText(err, 'That did not work. Please try again.'));
      onReload();
    } finally {
      setBusy(null);
    }
  };

  const add = (files) => run('Uploading photos…', async () => {
    const take = files.slice(0, room);
    for (let i = 0; i < take.length; i += 1) {
      const label = take.length > 1 ? `Uploading photo ${i + 1} of ${take.length}…` : 'Uploading photo…';
      setBusy({ label, value: 0 });
      // eslint-disable-next-line no-await-in-loop
      onChange(await addPhoto(token, take[i], (value) => setBusy({ label, value })));
    }
    setNotice(files.length > take.length
      ? `Added ${take.length}. The form only had room for ${take.length} more, so ${files.length - take.length} ${files.length - take.length === 1 ? 'was' : 'were'} left out.`
      : `${take.length === 1 ? 'Photo' : `${take.length} photos`} added. They appear in the warehouse form by themselves.`);
  });

  const replace = (photo, file) => run('Replacing photo…', async () => {
    setBusy({ label: 'Replacing photo…', value: 0 });
    onChange(await replacePhoto(token, photo.path, file, (value) => setBusy({ label: 'Replacing photo…', value })));
    setNotice('Photo replaced.');
  });

  const remove = (photo) => {
    if (!window.confirm('Remove this photo?')) return;
    run('Removing photo…', async () => {
      onChange(await removePhoto(token, photo.path));
      setNotice('Photo removed.');
    });
  };

  const makeMain = (photo) => run('Saving…', async () => {
    onChange(await setMainPhoto(token, photo.path));
    setNotice('Main photo set. The warehouse form moves it to the front.');
  });

  return (
    <>
      <Header
        eyebrow="Product photos"
        title={info.productName || 'New product'}
        subtitle={`${info.photos.length} of ${info.maxPhotos} photo${info.maxPhotos === 1 ? '' : 's'} uploaded`}
        expiresAt={info.expiresAt}
        live={live}
      />
      <div className="space-y-4">
        {info.status === 'expired' && <Notice tone="warn">This code has expired. Ask for a new QR code on the warehouse screen.</Notice>}
        {info.status === 'closed' && <Notice tone="info">The product form has been closed, so these photos can no longer be changed here.</Notice>}
        {notice && <Notice tone="ok">{notice}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}

        {busy ? (
          <Progress label={busy.label} value={busy.value} />
        ) : live && (
          room > 0 ? (
            <>
              <PickButtons
                accept="image/*"
                cameraLabel="Take photo"
                galleryLabel={room > 1 ? 'From gallery (several)' : 'From gallery'}
                multiple={room > 1}
                onFiles={add}
              />
              <p className="text-xs text-gray-400 px-1">Room for {room} more. Photos are shrunk on this phone before uploading.</p>
            </>
          ) : (
            <Notice tone="info">All {info.maxPhotos} photo slots are used. Replace or remove one to change it.</Notice>
          )
        )}

        {info.photos.length > 0 && (
          <div>
            <div className="flex items-baseline justify-between px-1 mb-2">
              <h2 className="font-bold">Uploaded photos</h2>
              {!info.mainPath && live && <span className="text-xs text-gray-500">Tap “Set main” for the cover photo</span>}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {info.photos.map((photo) => (
                <PhotoTile
                  key={photo.path}
                  photo={photo}
                  isMain={photo.path === info.mainPath}
                  disabled={!live || Boolean(busy)}
                  onMain={() => makeMain(photo)}
                  onReplace={(file) => replace(photo, file)}
                  onRemove={() => remove(photo)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// --- Page --------------------------------------------------------------------------

export default function WarehouseUploads() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const pathKind = /video-upload/i.test(location.pathname) ? 'video' : /photo-upload/i.test(location.pathname) ? 'photo' : null;
  const code = parseUploadCode(params.get('code') || '', params.get('kind') || pathKind);

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      setInfo(await fetchUpload(code.token, code.kind));
    } catch (err) {
      setInfo(null);
      setError(errorText(err, 'This code could not be read.'));
    } finally {
      setLoading(false);
    }
  }, [code?.token, code?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setInfo(null);
    load();
  }, [load]);

  // A refresh after a failed change, without the loading screen.
  const reload = useCallback(() => {
    if (code) fetchUpload(code.token, code.kind).then(setInfo).catch(() => {});
  }, [code?.token, code?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScan = (text) => {
    const scanned = parseUploadCode(text);
    if (!scanned) return false;
    const query = new URLSearchParams({ code: scanned.token });
    if (scanned.kind) query.set('kind', scanned.kind);
    navigate(`${ROUTE}?${query}`, { replace: true });
    return true;
  };

  const scanAgain = () => navigate(ROUTE, { replace: true });
  const badCode = params.get('code') && !code;
  const showScanner = !code;

  return (
    <div className={`min-h-screen bg-gray-50 text-gray-900 ${showScanner ? 'pb-[62vh] lg:pb-0' : ''}`}>
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-6 sm:py-10">
        {showScanner ? (
          <>
            <div className="mb-6 text-center lg:mb-8">
              <p className="text-[11px] font-bold uppercase tracking-widest text-orange-600">PAK EV warehouse</p>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight mt-1">Upload from your phone</h1>
              <p className="text-gray-500 text-sm sm:text-base mt-2 max-w-md mx-auto">
                Scan the QR code the warehouse app shows for a counting video or product photos, then take them with your camera or pick them from your gallery.
              </p>
            </div>
            {badCode && <div className="mb-4"><Notice tone="error">That link does not hold a valid code. Scan the QR code again.</Notice></div>}
            <QrScannerPanel onResult={onScan} />
          </>
        ) : loading && !info ? (
          <div className="space-y-4">
            <div className="h-36 rounded-3xl bg-gray-200 animate-pulse" />
            <div className="h-24 rounded-2xl bg-gray-100 animate-pulse" />
          </div>
        ) : error ? (
          <Notice tone="error">{error}</Notice>
        ) : info?.kind === 'video' ? (
          <VideoUpload token={code.token} info={info} onChange={setInfo} onReload={reload} />
        ) : info?.kind === 'photo' ? (
          <PhotoUpload token={code.token} info={info} onChange={setInfo} onReload={reload} />
        ) : null}

        {!showScanner && (
          <button
            type="button"
            onClick={scanAgain}
            className="mt-6 w-full py-3 rounded-2xl border border-gray-300 text-sm font-semibold text-gray-700 hover:border-orange-500 hover:text-orange-700 transition"
          >
            Scan another code
          </button>
        )}
      </main>
    </div>
  );
}
