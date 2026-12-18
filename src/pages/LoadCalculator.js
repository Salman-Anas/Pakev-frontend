import { useState, useRef, useMemo } from 'react';
import Navbar from '../components/Navbar';

const APPLIANCE_WATTAGES = {
  select: 0,
  // Fan types
  dc: 20,
  ac: 80,
  ceiling: 100,
  pedestal: 120,
  // Light types
  led5: 5,
  led7: 7,
  led9: 9,
  led12: 12,
  led15: 15,
  // TV types
  lcd32: 100,
  lcd40: 120,
  lcd50: 150,
  led32: 80,
  led40: 100,
  led50: 120,
  // Fridge types
  mini: 200,
  medium: 300,
  large: 400,
  // Washing Machine types
  automatic: 500,
  semiautomatic: 400,
  // Water Pump types
  pump0_5: 375,
  pump1: 750,
  // Computer types
  desktop: 200,
  gaming: 400,
  // Iron types
  regular: 1000,
  steam: 1200,
  // Split AC types
  ac1ton: 1200,
  ac1_5ton: 1800,
  ac2ton: 2400,
  // Inverter AC types
  inverter1ton: 1000,
  inverter1_5ton: 1500,
  inverter2ton: 2000,
  // Laptop types
  laptop13: 65,
  laptop15: 90,
  laptop17: 120,
  // Microwave types
  microwave20: 800,
  microwave25: 1000,
  microwave30: 1200,
  // Other types
  other: 0
};

const TIME_OPTIONS = [
  { value: 0.016666667, label: '1 Min' },
  { value: 0.033333333, label: '2 Min' },
  { value: 0.083333333, label: '5 Min' },
  { value: 0.166666667, label: '10 Min' },
  { value: 0.25, label: '15 Min' },
  { value: 0.5, label: '30 Min' },
  { value: 1, label: '1 Hr' },
  { value: 2, label: '2 Hrs' },
  { value: 3, label: '3 Hrs' },
  { value: 4, label: '4 Hrs' },
  { value: 5, label: '5 Hrs' },
  { value: 6, label: '6 Hrs' },
  { value: 7, label: '7 Hrs' },
  { value: 8, label: '8 Hrs' },
  { value: 9, label: '9 Hrs' },
  { value: 10, label: '10 Hrs' },
  { value: 12, label: '12 Hrs' },
  { value: 14, label: '14 Hrs' },
  { value: 16, label: '16 Hrs' },
  { value: 18, label: '18 Hrs' },
  { value: 20, label: '20 Hrs' },
  { value: 24, label: '24 Hrs' }
];

const BATTERY_VOLTAGES = [
  { value: 12, label: '12V Battery' },
  { value: 24, label: '24V Battery' },
  { value: 48, label: '48V Battery' },
  { value: 72, label: '72V Battery' }
];
const APPLIANCES = [
  { key: 'fan', title: 'Fan', icon: '🌀', options: [
    { value: 'dc', label: 'DC Fan' }, { value: 'ac', label: 'AC Fan' },
    { value: 'ceiling', label: 'Ceiling Fan' }, { value: 'pedestal', label: 'Pedestal Fan' }] },
  { key: 'light', title: 'Light', icon: '💡', options: [
    { value: 'led5', label: '5W LED' }, { value: 'led7', label: '7W LED' }, { value: 'led9', label: '9W LED' },
    { value: 'led12', label: '12W LED' }, { value: 'led15', label: '15W LED' }] },
  { key: 'tv', title: 'TV', icon: '📺', options: [
    { value: 'lcd32', label: '32" LCD TV' }, { value: 'lcd40', label: '40" LCD TV' }, { value: 'lcd50', label: '50" LCD TV' },
    { value: 'led32', label: '32" LED TV' }, { value: 'led40', label: '40" LED TV' }, { value: 'led50', label: '50" LED TV' }] },
  { key: 'fridge', title: 'Refrigerator', icon: '🧊', options: [
    { value: 'mini', label: 'Mini Fridge' }, { value: 'medium', label: 'Medium Fridge' }, { value: 'large', label: 'Large Fridge' }] },
  { key: 'washer', title: 'Washing Machine', icon: '🧺', options: [
    { value: 'automatic', label: 'Automatic' }, { value: 'semiautomatic', label: 'Semi-Automatic' }] },
  { key: 'pump', title: 'Water Pump', icon: '💧', options: [
    { value: 'pump0_5', label: '0.5 HP Pump' }, { value: 'pump1', label: '1.0 HP Pump' }] },
  { key: 'computer', title: 'Computer', icon: '🖥️', options: [
    { value: 'desktop', label: 'Desktop PC' }, { value: 'gaming', label: 'Gaming PC' }] },
  { key: 'iron', title: 'Iron', icon: '👕', options: [
    { value: 'regular', label: 'Regular Iron' }, { value: 'steam', label: 'Steam Iron' }] },
  { key: 'splitac', title: 'Split AC', icon: '❄️', options: [
    { value: 'ac1ton', label: '1.0 Ton AC' }, { value: 'ac1_5ton', label: '1.5 Ton AC' }, { value: 'ac2ton', label: '2.0 Ton AC' }] },
  { key: 'inverterac', title: 'Inverter AC', icon: '🌬️', options: [
    { value: 'inverter1ton', label: '1.0 Ton Inverter AC' }, { value: 'inverter1_5ton', label: '1.5 Ton Inverter AC' },
    { value: 'inverter2ton', label: '2.0 Ton Inverter AC' }] },
  { key: 'laptop', title: 'Laptop', icon: '💻', options: [
    { value: 'laptop13', label: '13" Laptop' }, { value: 'laptop15', label: '15" Laptop' }, { value: 'laptop17', label: '17" Laptop' }] },
  { key: 'microwave', title: 'Microwave', icon: '🍲', options: [
    { value: 'microwave20', label: '20L Microwave' }, { value: 'microwave25', label: '25L Microwave' },
    { value: 'microwave30', label: '30L Microwave' }] },
];

const calculateTotal = (count, hours, wattage) => {
  const total = wattage * count;
  return { watts: total, kwh: (total * hours) / 1000 };
};

const fieldClass = 'w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition';

function ApplianceCard({ appliance, row, onChange }) {
  const { watts } = calculateTotal(row.count, row.hours, APPLIANCE_WATTAGES[row.type] || 0);
  const active = row.type !== 'select' && row.count > 0;
  const setCount = (n) => onChange({ ...row, count: Math.max(0, Math.min(999, n)) });

  return (
    <div className={`bg-white rounded-2xl border-2 p-4 sm:p-5 shadow-sm transition-all duration-200 ${active ? 'border-orange-500' : 'border-gray-100'}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className={`w-10 h-10 flex-none rounded-xl flex items-center justify-center text-xl ${active ? 'bg-orange-100' : 'bg-gray-100'}`} aria-hidden="true">{appliance.icon}</span>
          <h3 className="font-bold text-gray-900 truncate">{appliance.title}</h3>
        </div>
        <span className={`text-sm font-bold whitespace-nowrap ${active ? 'text-orange-600' : 'text-gray-400'}`}>{watts.toLocaleString()} W</span>
      </div>

      <select
        value={row.type}
        onChange={(e) => onChange({ ...row, type: e.target.value, count: row.count || (e.target.value !== 'select' ? 1 : 0) })}
        className={`${fieldClass} mb-3`}
        aria-label={`${appliance.title} type`}
      >
        <option value="select">Select {appliance.title.toLowerCase()} type</option>
        {appliance.options.map((o) => (
          <option key={o.value} value={o.value}>{o.label} ({APPLIANCE_WATTAGES[o.value]}W)</option>
        ))}
      </select>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">Quantity</span>
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
            <button type="button" onClick={() => setCount(row.count - 1)} className="w-11 h-11 flex-none text-xl font-bold text-gray-700 hover:bg-orange-500 hover:text-white transition" aria-label={`Fewer ${appliance.title}`}>−</button>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={row.count}
              onChange={(e) => setCount(parseInt(e.target.value, 10) || 0)}
              className="w-full min-w-0 h-11 bg-transparent text-center font-bold focus:outline-none"
              aria-label={`${appliance.title} quantity`}
            />
            <button type="button" onClick={() => setCount(row.count + 1)} className="w-11 h-11 flex-none text-xl font-bold text-gray-700 hover:bg-orange-500 hover:text-white transition" aria-label={`More ${appliance.title}`}>+</button>
          </div>
        </div>
        <label className="block">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">Hours per day</span>
          <select value={row.hours} onChange={(e) => onChange({ ...row, hours: parseFloat(e.target.value) })} className={`${fieldClass} h-11 py-0`}>
            {TIME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

export default function LoadCalculator() {
  const [rows, setRows] = useState(() =>
    Object.fromEntries(APPLIANCES.map((a) => [a.key, { type: 'select', count: 0, hours: 1 }]))
  );
  const [batteryVoltage, setBatteryVoltage] = useState(null);

  const resultRef = useRef(null);

  const { totalWatts, totalKwh } = useMemo(() => {
    let w = 0;
    let k = 0;
    Object.values(rows).forEach((r) => {
      const res = calculateTotal(r.count, r.hours, APPLIANCE_WATTAGES[r.type] || 0);
      w += res.watts;
      k += res.kwh;
    });
    return { totalWatts: w, totalKwh: k };
  }, [rows]);

  // Wh/day divided by voltage, plus a 20% safety margin
  const recommendedAh = batteryVoltage ? Math.ceil(((totalKwh * 1000) / batteryVoltage) * 1.2) : null;

  const updateRow = (key) => (row) => setRows((prev) => ({ ...prev, [key]: row }));
  const reset = () => {
    setRows(Object.fromEntries(APPLIANCES.map((a) => [a.key, { type: 'select', count: 0, hours: 1 }])));
    setBatteryVoltage(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 pb-24 lg:pb-0">
      <Navbar />

      <header className="bg-black text-white relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-orange-500 rounded-full blur-3xl opacity-20" />
        <div className="relative max-w-7xl mx-auto px-4 py-10 sm:py-14 text-center">
          <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-widest text-orange-400 mb-3">Solar & backup power</span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">Load Calculator</h1>
          <p className="text-gray-300 text-sm sm:text-base max-w-xl mx-auto">Add what you run at home and for how long. We'll work out your daily usage and the battery you need.</p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:py-10">
        <div className="grid lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 min-w-0">
            {APPLIANCES.map((a) => (
              <ApplianceCard key={a.key} appliance={a} row={rows[a.key]} onChange={updateRow(a.key)} />
            ))}
          </div>

          <aside ref={resultRef} className="lg:sticky lg:top-32 bg-black text-white rounded-2xl shadow-xl overflow-hidden">
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-bold uppercase tracking-widest text-orange-400">Total load</h2>
                <button type="button" onClick={reset} className="text-xs text-gray-400 hover:text-white underline">Reset</button>
              </div>
              <p className="text-4xl font-black">{totalWatts.toLocaleString()}<span className="text-lg font-bold text-gray-400 ml-1">W</span></p>
              <p className="text-gray-300 mt-1">{totalKwh.toFixed(2)} kWh per day</p>

              <h2 className="text-xs font-bold uppercase tracking-widest text-orange-400 mt-8 mb-3">Battery voltage</h2>
              <div className="grid grid-cols-4 gap-2">
                {BATTERY_VOLTAGES.map((v) => (
                  <button
                    key={v.value}
                    type="button"
                    onClick={() => setBatteryVoltage(v.value)}
                    aria-pressed={batteryVoltage === v.value}
                    className={`py-2.5 rounded-xl font-bold text-sm border-2 transition ${batteryVoltage === v.value ? 'bg-orange-500 border-orange-500 text-black' : 'border-gray-700 text-white hover:border-orange-500'}`}
                  >
                    {v.value}V
                  </button>
                ))}
              </div>
            </div>
            <div className="bg-orange-500 text-black p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-widest">Recommended battery</p>
              {recommendedAh != null ? (
                <p className="text-3xl font-black mt-1">{recommendedAh}Ah <span className="text-xl">{batteryVoltage}V</span></p>
              ) : (
                <p className="text-sm font-semibold mt-1">Pick a battery voltage above</p>
              )}
              <p className="text-xs mt-1 font-medium">Includes a 20% safety margin</p>
            </div>
          </aside>
        </div>

      </main>

      {/* Phone: running total pinned to the bottom */}
      <button
        type="button"
        onClick={() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-black text-white px-4 py-3 flex items-center justify-between shadow-[0_-4px_20px_rgba(0,0,0,0.25)]"
      >
        <span className="text-left">
          <span className="block text-[10px] font-bold uppercase tracking-widest text-orange-400">Total load</span>
          <span className="block font-black text-lg leading-tight">{totalWatts.toLocaleString()} W · {totalKwh.toFixed(2)} kWh/day</span>
        </span>
        <span className="text-sm font-bold text-orange-400 whitespace-nowrap">{recommendedAh != null ? `${recommendedAh}Ah ${batteryVoltage}V` : 'See result ↓'}</span>
      </button>
    </div>
  );
}
