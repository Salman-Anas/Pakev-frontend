import React, { useEffect, useRef, useState } from 'react';
import QrScanner from 'qr-scanner';

/**
 * Camera QR scanner. On a phone it sits docked at the bottom of the screen;
 * on a larger screen it is a card in the page. onResult gets the QR text;
 * onResult returning false (not a code we know) keeps scanning.
 */
export default function QrScannerPanel({ onResult, hint }) {
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const fileRef = useRef(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const [state, setState] = useState('starting'); // starting | scanning | denied | nocamera | error
  const [message, setMessage] = useState('');

  const handle = (text) => {
    if (onResultRef.current(text) === false) {
      setMessage('That is not a warehouse upload code. Scan the QR code on the warehouse screen.');
      return false;
    }
    return true;
  };

  const start = async () => {
    setState('starting');
    setMessage('');
    try {
      if (!(await QrScanner.hasCamera())) {
        setState('nocamera');
        return;
      }
      if (!scannerRef.current) {
        scannerRef.current = new QrScanner(
          videoRef.current,
          (result) => {
            if (handle(result.data)) scannerRef.current?.stop();
          },
          {
            preferredCamera: 'environment',
            returnDetailedScanResult: true,
            highlightScanRegion: true,
            highlightCodeOutline: true,
            maxScansPerSecond: 8,
          },
        );
      }
      await scannerRef.current.start();
      setState('scanning');
    } catch (error) {
      const denied = /NotAllowed|Permission|denied/i.test(String(error?.name || error?.message || error));
      setState(denied ? 'denied' : 'error');
    }
  };

  useEffect(() => {
    start();
    return () => {
      scannerRef.current?.destroy();
      scannerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No camera, or no permission: read the code from a photo of it instead.
  const scanPicture = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      handle(result.data);
    } catch {
      setMessage('No QR code found in that picture. Try again closer to the screen.');
    }
  };

  const stopped = state === 'denied' || state === 'nocamera' || state === 'error';

  return (
    <section
      aria-label="QR code scanner"
      className="fixed inset-x-0 bottom-0 z-40 lg:static lg:z-auto lg:mx-auto lg:max-w-md bg-black text-white rounded-t-3xl lg:rounded-3xl shadow-[0_-8px_30px_rgba(0,0,0,0.35)] lg:shadow-xl overflow-hidden"
    >
      <div className="relative px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-orange-500 rounded-full blur-3xl opacity-25 pointer-events-none" />
        <div className="relative flex items-center justify-between gap-3 mb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-orange-400">Warehouse uploads</p>
            <p className="text-sm text-gray-300">{hint || 'Point the camera at the QR code on the warehouse screen.'}</p>
          </div>
          <span className={`flex-none h-2.5 w-2.5 rounded-full ${state === 'scanning' ? 'bg-orange-500 animate-pulse' : 'bg-gray-600'}`} aria-hidden="true" />
        </div>

        <div className="relative rounded-2xl overflow-hidden bg-gray-900 aspect-square max-h-[42vh] lg:max-h-none mx-auto">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          {state === 'starting' && (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-gray-400">Starting the camera…</p>
          )}
          {stopped && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-gray-200">
                {state === 'denied'
                  ? 'Camera access was blocked. Allow the camera for this site in your browser settings, or scan a photo of the code.'
                  : state === 'nocamera'
                    ? 'No camera found on this device. Scan a photo of the code instead.'
                    : 'The camera could not start.'}
              </p>
              {state !== 'nocamera' && (
                <button type="button" onClick={start} className="px-4 py-2 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600">
                  Try again
                </button>
              )}
            </div>
          )}
        </div>

        {message && <p className="relative mt-3 text-sm text-orange-300" role="alert">{message}</p>}

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative mt-3 w-full py-2.5 rounded-xl border border-gray-700 text-sm font-semibold text-gray-200 hover:border-orange-500 hover:text-white transition"
        >
          Scan from a photo instead
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={scanPicture} />
      </div>
    </section>
  );
}
