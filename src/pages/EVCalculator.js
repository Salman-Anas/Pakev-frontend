import React, { useState, useEffect, useRef, useMemo } from 'react';
import Navbar from '../components/Navbar';
import { loadEVCalculatorData } from '../services/evCalculatorData';

const getId = (item) => item?.id || item?._id;
const rs = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
const hoursLabel = (h) => (h == null ? '—' : `${Number(h.toFixed(1))} hrs`);

function Step({ number, title, hint, done, locked, children, innerRef }) {
  return (
    <section
      ref={innerRef}
      className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-6 transition-all duration-300 ${locked ? 'border-gray-100 opacity-50' : 'border-gray-100'}`}
    >
      <div className="flex items-center gap-3 mb-4">
        <span className={`w-8 h-8 flex-none rounded-full flex items-center justify-center text-sm font-bold transition-colors ${done ? 'bg-orange-500 text-white' : locked ? 'bg-gray-100 text-gray-400' : 'bg-black text-white'}`}>
          {done ? (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
          ) : number}
        </span>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">{title}</h2>
          {hint && <p className="text-xs sm:text-sm text-gray-500">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function OptionCard({ selected, onClick, big, small, extra }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative text-left rounded-xl border-2 p-3 sm:p-4 transition-all duration-200 ${selected ? 'border-orange-500 bg-orange-50 shadow-md' : 'border-gray-100 bg-gray-50 hover:border-gray-300 hover:bg-white'}`}
    >
      <span className={`block text-xl sm:text-2xl font-black leading-none ${selected ? 'text-orange-600' : 'text-gray-900'}`}>{big}</span>
      <span className="block mt-2 text-xs sm:text-sm font-medium text-gray-600 line-clamp-2">{small}</span>
      {extra && <span className="block mt-1 text-xs text-gray-400">{extra}</span>}
      {selected && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-orange-500" />}
    </button>
  );
}

const Empty = ({ children }) => <p className="text-sm text-gray-400 italic">{children}</p>;

export default function EVCalculator() {
  const [bikes, setBikes] = useState([]);
  const [ranges, setRanges] = useState([]);

  const [selectedBike, setSelectedBike] = useState(null);
  const [selectedKit, setSelectedKit] = useState(null);
  const [selectedBattery, setSelectedBattery] = useState(null);
  const [selectedCharger, setSelectedCharger] = useState(null);

  const [loading, setLoading] = useState(true);
  const stepRefs = [useRef(null), useRef(null), useRef(null), useRef(null), useRef(null)];

  useEffect(() => {
    const fetchData = async () => {
        try {
            // Bikes, kits, batteries, chargers and ranges come from Supabase
            const evData = await loadEVCalculatorData();
            setBikes(evData.bikes);
            setRanges(evData.ranges);
        } catch (error) {
            console.error("Failed to load calculator data", error);
        } finally {
            setLoading(false);
        }
    };
    fetchData();
  }, []);

  const rangeOf = useMemo(() => {
    const map = new Map();
    ranges.forEach((r) => map.set(`${getId(r.kit) || r.kit}|${getId(r.battery) || r.battery}`, Number(r.range)));
    return (kit, bat) => map.get(`${getId(kit)}|${getId(bat)}`);
  }, [ranges]);

  // Step 2: one option per kit, shown by its top speed.
  const speedOptions = useMemo(
    () => [...(selectedBike?.kits || [])].filter(Boolean).sort((a, b) => Number(a.topSpeed) - Number(b.topSpeed)),
    [selectedBike]
  );

  // Step 3: one option per battery, shown by the range it gives with this kit.
  const rangeOptions = useMemo(() => {
    const list = (selectedKit?.batteries || []).filter(Boolean).map((bat) => ({ bat, range: rangeOf(selectedKit, bat) }));
    return list.sort((a, b) => (a.range ?? Infinity) - (b.range ?? Infinity));
  }, [selectedKit, rangeOf]);

  // Step 4: one option per charger, shown by the time it takes to charge this battery.
  const chargeOptions = useMemo(() => {
    const batAmps = Number(selectedBattery?.amperes) || 0;
    const list = (selectedBattery?.chargers || []).filter(Boolean).map((chg) => ({
      chg,
      hours: batAmps && Number(chg.amperes) ? batAmps / Number(chg.amperes) : null,
    }));
    return list.sort((a, b) => (a.hours ?? Infinity) - (b.hours ?? Infinity));
  }, [selectedBattery]);

  const goTo = (i) => setTimeout(() => stepRefs[i].current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);

  const pickBike = (bike) => {
    setSelectedBike(bike); setSelectedKit(null); setSelectedBattery(null); setSelectedCharger(null); goTo(1);
  };
  const pickKit = (kit) => {
    setSelectedKit(kit); setSelectedBattery(null); setSelectedCharger(null); goTo(2);
  };
  const pickBattery = (bat) => {
    setSelectedBattery(bat); setSelectedCharger(null); goTo(3);
  };
  const pickCharger = (chg) => {
    setSelectedCharger(chg); goTo(4);
  };

  const kitPrice = selectedKit?.price || 0;
  const fittingPrice = selectedKit?.fittingCost || 0;
  const batteryPrice = selectedBattery?.price || 0;
  const boxPrice = selectedBattery?.boxPrice || 0;
  const chargerPrice = selectedCharger?.price || 0;
  const totalPrice = kitPrice + fittingPrice + batteryPrice + boxPrice + chargerPrice;
  const complete = Boolean(selectedCharger);

  const selectedRange = selectedKit && selectedBattery ? rangeOf(selectedKit, selectedBattery) : null;
  const selectedHours = chargeOptions.find((o) => getId(o.chg) === getId(selectedCharger))?.hours ?? null;

  const lines = [
    { label: 'Motor kit', detail: selectedKit && `${selectedKit.name} · ${selectedKit.topSpeed} km/h`, value: kitPrice },
    { label: 'Fitting', value: fittingPrice },
    { label: 'Battery', detail: selectedBattery && `${selectedBattery.name}${selectedRange ? ` · ${selectedRange} km` : ''}`, value: batteryPrice },
    { label: 'Battery box', value: boxPrice },
    { label: 'Charger', detail: selectedCharger && `${selectedCharger.name} · ${hoursLabel(selectedHours)}`, value: chargerPrice },
  ];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar />

      {/* Hero */}
      <header className="bg-black text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-orange-500 rounded-full blur-3xl opacity-20" />
        <div className="absolute -bottom-32 -left-20 w-72 h-72 bg-orange-500 rounded-full blur-3xl opacity-10" />
        <div className="relative max-w-7xl mx-auto px-4 py-10 sm:py-14 text-center">
          <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-widest text-orange-400 mb-3">Petrol to electric</span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">EV Conversion Calculator</h1>
          <p className="text-gray-300 text-sm sm:text-base max-w-xl mx-auto">Pick your bike, then how fast, how far and how quickly it charges. We'll price the whole conversion.</p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-10">
        {loading ? (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 bg-white rounded-2xl border border-gray-100 animate-pulse" />)}</div>
            <div className="h-80 bg-gray-200 rounded-2xl animate-pulse" />
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-4 min-w-0">

              <Step number={1} title="Choose your bike" hint="Swipe to see all engine sizes" done={!!selectedBike} innerRef={stepRefs[0]}>
                {bikes.length === 0 ? <Empty>The calculator could not load. Please try again later.</Empty> : (
                  <div className="-mx-4 sm:-mx-6 px-4 sm:px-6 scroll-px-4 sm:scroll-px-6 flex gap-2 sm:gap-3 overflow-x-auto py-1 snap-x" style={{ scrollbarWidth: 'none' }}>
                    {bikes.map((bike) => {
                      const active = getId(bike) === getId(selectedBike);
                      return (
                        <button
                          key={getId(bike)}
                          type="button"
                          onClick={() => pickBike(bike)}
                          aria-pressed={active}
                          className={`snap-start flex-none flex items-center gap-2 px-4 sm:px-5 py-3 rounded-full border-2 font-bold text-sm sm:text-base whitespace-nowrap transition-all duration-200 ${active ? 'bg-orange-500 border-orange-500 text-white shadow-lg scale-105' : 'bg-white border-gray-200 text-gray-800 hover:border-black'}`}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="5.5" cy="17" r="3.5" strokeWidth={2} /><circle cx="18.5" cy="17" r="3.5" strokeWidth={2} /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.5 17l4-7h5l4 7M9.5 10L8 6H6m8.5 4l1.5-4h2" /></svg>
                          {bike.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </Step>

              <Step number={2} title="Top speed" hint={selectedBike ? `Motor kits that fit a ${selectedBike.name}` : 'Choose a bike first'} done={!!selectedKit} locked={!selectedBike} innerRef={stepRefs[1]}>
                {selectedBike && (speedOptions.length === 0 ? <Empty>No kits for this bike yet.</Empty> : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                    {speedOptions.map((kit) => (
                      <OptionCard key={getId(kit)} selected={getId(kit) === getId(selectedKit)} onClick={() => pickKit(kit)}
                        big={<>{kit.topSpeed}<span className="text-sm font-bold ml-1">km/h</span></>}
                        small={kit.name} extra={rs(kit.price)} />
                    ))}
                  </div>
                ))}
              </Step>

              <Step number={3} title="Range per charge" hint={selectedKit ? 'Batteries that work with this kit' : 'Choose a top speed first'} done={!!selectedBattery} locked={!selectedKit} innerRef={stepRefs[2]}>
                {selectedKit && (rangeOptions.length === 0 ? <Empty>No batteries for this kit yet.</Empty> : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                    {rangeOptions.map(({ bat, range }) => (
                      <OptionCard key={getId(bat)} selected={getId(bat) === getId(selectedBattery)} onClick={() => pickBattery(bat)}
                        big={range ? <>{range}<span className="text-sm font-bold ml-1">km</span></> : <span className="text-base">Ask us</span>}
                        small={bat.name} extra={rs(bat.price)} />
                    ))}
                  </div>
                ))}
              </Step>

              <Step number={4} title="Charging time" hint={selectedBattery ? 'Chargers for this battery, fastest first' : 'Choose a range first'} done={!!selectedCharger} locked={!selectedBattery} innerRef={stepRefs[3]}>
                {selectedBattery && (chargeOptions.length === 0 ? <Empty>No chargers for this battery yet.</Empty> : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
                    {chargeOptions.map(({ chg, hours }) => (
                      <OptionCard key={getId(chg)} selected={getId(chg) === getId(selectedCharger)} onClick={() => pickCharger(chg)}
                        big={hours == null ? <span className="text-base">—</span> : <>{Number(hours.toFixed(1))}<span className="text-sm font-bold ml-1">hrs</span></>}
                        small={chg.name} extra={rs(chg.price)} />
                    ))}
                  </div>
                ))}
              </Step>
            </div>

            {/* Summary */}
            <aside ref={stepRefs[4]} className="lg:sticky lg:top-32 bg-black text-white rounded-2xl shadow-xl overflow-hidden">
              <div className="p-5 sm:p-6">
                <h2 className="text-xs font-bold uppercase tracking-widest text-orange-400 mb-1">Your conversion</h2>
                <p className="text-lg font-bold mb-5">{selectedBike ? `${selectedBike.name} bike` : 'Nothing selected yet'}</p>
                <dl className="space-y-3 text-sm">
                  {lines.map((l) => (
                    <div key={l.label} className="flex justify-between gap-4">
                      <dt className="min-w-0">
                        <span className="text-gray-300">{l.label}</span>
                        {l.detail && <span className="block text-xs text-gray-500 truncate">{l.detail}</span>}
                      </dt>
                      <dd className="font-semibold whitespace-nowrap">{l.value ? rs(l.value) : '—'}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="bg-orange-500 text-black p-5 sm:p-6">
                <p className="text-xs font-bold uppercase tracking-widest">Total (including fitting)</p>
                <p className="text-3xl font-black mt-1">{complete ? `${rs(totalPrice)}/-` : '—'}</p>
                {!complete && <p className="text-xs mt-1 font-medium">Finish all 4 steps to see your price</p>}
              </div>
            </aside>
          </div>
        )}

      </main>
    </div>
  );
}
