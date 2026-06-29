import { Load } from '../types';

const CITIES = [
  "Addis Ababa (Bole Cargo)",
  "Adama Logistics Hub",
  "Djibouti Port Dry Dock",
  "Hawassa Industrial Zone",
  "Kombolcha Industrial Park",
  "Mekelle Transit Station",
  "Dire Dawa Dry Port",
  "Gondar Terminal Hub",
  "Bahir Dar Cargo Station",
  "Lemi Cement Center",
  "Jigjiga Dry Port Gate"
];

const CARGO_COMMODITIES = [
  "Agricultural Coffee Bean Export Packs",
  "Raw Manufacturing Steel Rolls",
  "Refrigerated Medical Vaccines",
  "Assembled Textile Garments",
  "High-Grade Lemi Portland Cement Bags",
  "Tanner Leather Sheet Bales",
  "Sub-Saharan Fertilizer Compound",
  "Heavy Crane Machinery Components",
  "Petroleum Fuel Drums",
  "Solar Power Inverter Modules",
  "Folkloric Cotton Fabric Spools"
];

const WEIGHTS = [
  "3.5 Tons", "5.0 Tons", "8.2 Tons", "12.5 Tons", "15.0 Tons",
  "18.5 Tons", "22.0 Tons", "24.5 Tons", "9.8 Tons", "11.2 Tons"
];

export function runMangadStressTest(brokerId: string = 'system_stress_bot'): Load[] {
  const generated: Load[] = [];
  const now = Date.now();

  for (let i = 1; i <= 50; i++) {
    // Select origin and distinct destination
    const originIdx = Math.floor(Math.random() * CITIES.length);
    let destIdx = Math.floor(Math.random() * CITIES.length);
    if (destIdx === originIdx) {
      destIdx = (destIdx + 1) % CITIES.length;
    }

    const pickup = CITIES[originIdx];
    const delivery = CITIES[destIdx];
    const cargoType = CARGO_COMMODITIES[Math.floor(Math.random() * CARGO_COMMODITIES.length)];
    const weight = WEIGHTS[Math.floor(Math.random() * WEIGHTS.length)];
    
    // Generate logical numeric estimations based on transport distances
    const distance = Math.floor(Math.random() * 700) + 120; // 120 to 820 km
    const basePrice = distance * 11; // around $11 per kilometer standard freight rates in eastern africa
    const price = Math.round(basePrice + Math.floor(Math.random() * 400) - 200);

    const load: Load = {
      id: `stress_load_${i}_${Math.random().toString(36).substr(2, 5)}`,
      pickupLoc: pickup,
      deliveryLoc: delivery,
      price: Math.max(price, 850),
      distance,
      cargoType,
      weight,
      brokerId,
      status: 'available',
      createdAt: new Date(now - i * (5 * 60 * 1000)).toISOString() // slightly staggered creation timestamps
    };

    generated.push(load);
  }

  // Retrieve current active loads from local storage
  const currentLoads: Load[] = JSON.parse(localStorage.getItem('mangadet_loads') || '[]');
  
  // Combine loads and save to stimulate DB
  const combined = [...generated, ...currentLoads];
  localStorage.setItem('mangadet_loads', JSON.stringify(combined));

  return generated;
}
