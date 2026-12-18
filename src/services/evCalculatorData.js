import { supabase } from '../lib/supabase';

const bySort = (a, b) => a.sort_order - b.sort_order;
const indexById = (rows) => new Map(rows.map((r) => [r.id, r]));

const query = async (table, columns = '*') => {
  const { data, error } = await supabase.from(table).select(columns);
  if (error) throw new Error(`${table}: ${error.message}`);
  return data;
};

// Reads the website_ev_* tables and rebuilds the nested shape the page uses
// (bike -> kits -> batteries -> chargers).
export async function loadEVCalculatorData() {
  if (!supabase) throw new Error('Supabase is not configured');
  const [chargers, batteries, kits, bikes, bikeKits, kitBatteries, batteryChargers, ranges] = await Promise.all([
    query('website_ev_chargers', 'id, name, price, amperes'),
    query('website_ev_batteries', 'id, name, price, box_price, amperes'),
    query('website_ev_kits', 'id, name, price, fitting_cost, top_speed'),
    query('website_ev_bikes', 'id, name, sort_order'),
    query('website_ev_bike_kits', 'bike_id, kit_id, sort_order'),
    query('website_ev_kit_batteries', 'kit_id, battery_id, sort_order'),
    query('website_ev_battery_chargers', 'battery_id, charger_id, sort_order'),
    query('website_ev_ranges', 'kit_id, battery_id, range_km'),
  ]);

  const chargerById = indexById(chargers.map((c) => ({
    id: c.id, name: c.name, price: Number(c.price), amperes: Number(c.amperes),
  })));

  const batteryById = indexById(batteries.map((b) => ({
    id: b.id,
    name: b.name,
    price: Number(b.price),
    boxPrice: Number(b.box_price),
    amperes: Number(b.amperes),
    chargers: batteryChargers.filter((l) => l.battery_id === b.id).sort(bySort)
      .map((l) => chargerById.get(l.charger_id)).filter(Boolean),
  })));

  const kitById = indexById(kits.map((k) => ({
    id: k.id,
    name: k.name,
    price: Number(k.price),
    fittingCost: Number(k.fitting_cost),
    topSpeed: k.top_speed,
    batteries: kitBatteries.filter((l) => l.kit_id === k.id).sort(bySort)
      .map((l) => batteryById.get(l.battery_id)).filter(Boolean),
  })));

  return {
    bikes: [...bikes].sort(bySort).map((b) => ({
      id: b.id,
      name: b.name,
      kits: bikeKits.filter((l) => l.bike_id === b.id).sort(bySort)
        .map((l) => kitById.get(l.kit_id)).filter(Boolean),
    })),
    ranges: ranges.map((r) => ({ kit: r.kit_id, battery: r.battery_id, range: r.range_km })),
  };
}
