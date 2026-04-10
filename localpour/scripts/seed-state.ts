/**
 * Local Pour — State Seeder
 * Seeds all major cities in a state one by one.
 *
 * Usage:
 *   npx tsx scripts/seed-state.ts --state indiana
 *   npx tsx scripts/seed-state.ts --state ohio
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

import { createClient } from '@supabase/supabase-js';

const GOOGLE_API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const SEARCH_RADIUS_METERS = 16000; // ~10 miles per point

if (!GOOGLE_API_KEY) { console.error('❌  Set GOOGLE_PLACES_API_KEY in .env.local'); process.exit(1); }
if (!SUPABASE_URL || !SUPABASE_KEY) { console.error('❌  Supabase env vars missing'); process.exit(1); }

const supabase = createClient(SUPABASE_URL!, SUPABASE_KEY!);

// ── Chain / non-coffee blocklist ──────────────────────────────────────────────
const CHAIN_PREFIXES = [
  'starbucks', 'dunkin', 'tim horton', "peet's", 'peets', 'caribou coffee',
  'dutch bros', 'biggby', "scooter's", 'scooters', 'human bean', 'black rock coffee',
  'seven brew', '7 brew', 'coffee beanery', 'bad ass coffee', "aroma joe",
  "ziggi's", 'ziggis', 'second cup', 'costa coffee', 'caffe nero',
  "gloria jean", "it's a grind", 'panera', 'mcdonald', 'burger king',
  "wendy's", 'wendys', 'taco bell', 'chick-fil-a', 'subway', 'chipotle',
  'sonic drive', 'dairy queen', 'barnes & noble', 'barnes and noble',
  'nordstrom', 'target cafe', 'whole foods', 'getgo', 'speedway', 'sheetz',
  'wawa', "casey's", 'circle k', 'tropical smoothie', 'jamba', 'smoothie king',
  'kolache factory', 'einstein bros', "bruegger", 'joe muggs',
];

function isChainOrIrrelevant(name: string): boolean {
  const lower = name.toLowerCase().trim();
  return CHAIN_PREFIXES.some(c => lower.startsWith(c) || lower.includes(c));
}

// ── State city lists ──────────────────────────────────────────────────────────
const STATES: Record<string, { name: string; lat: number; lng: number }[]> = {
  indiana: [
    { name: 'Indianapolis',   lat: 39.7684, lng: -86.1581 },
    { name: 'Fort Wayne',     lat: 41.0793, lng: -85.1394 },
    { name: 'Evansville',     lat: 37.9716, lng: -87.5711 },
    { name: 'South Bend',     lat: 41.6764, lng: -86.2520 },
    { name: 'Carmel',         lat: 39.9784, lng: -86.1180 },
    { name: 'Fishers',        lat: 39.9567, lng: -85.9669 },
    { name: 'Bloomington',    lat: 39.1653, lng: -86.5264 },
    { name: 'Hammond',        lat: 41.5836, lng: -87.5000 },
    { name: 'Gary',           lat: 41.5934, lng: -87.3465 },
    { name: 'Lafayette',      lat: 40.4167, lng: -86.8753 },
    { name: 'Muncie',         lat: 40.1934, lng: -85.3864 },
    { name: 'Terre Haute',    lat: 39.4667, lng: -87.4139 },
    { name: 'Kokomo',         lat: 40.4864, lng: -86.1336 },
    { name: 'Anderson',       lat: 40.1053, lng: -85.6803 },
    { name: 'Noblesville',    lat: 40.0456, lng: -86.0086 },
    { name: 'Greenwood',      lat: 39.6137, lng: -86.1069 },
    { name: 'Elkhart',        lat: 41.6820, lng: -85.9767 },
    { name: 'Mishawaka',      lat: 41.6620, lng: -86.1581 },
    { name: 'Columbus',       lat: 39.2014, lng: -85.9214 },
    { name: 'Jeffersonville',  lat: 38.2773, lng: -85.7372 },
    { name: 'New Albany',     lat: 38.2859, lng: -85.8241 },
    { name: 'Michigan City',  lat: 41.7075, lng: -86.8950 },
    { name: 'Goshen',         lat: 41.5742, lng: -85.8347 },
    { name: 'Valparaiso',     lat: 41.4731, lng: -87.0611 },
    { name: 'Portage',        lat: 41.5820, lng: -87.1764 },
    { name: 'Merrillville',   lat: 41.4731, lng: -87.3328 },
    { name: 'Crown Point',    lat: 41.4175, lng: -87.3675 },
    { name: 'Richmond',       lat: 39.8284, lng: -84.8902 },
    { name: 'Westfield',      lat: 40.0431, lng: -86.1277 },
    { name: 'Zionsville',     lat: 39.9520, lng: -86.2597 },
    { name: 'Avon',           lat: 39.7631, lng: -86.3986 },
    { name: 'Plainfield',     lat: 39.7042, lng: -86.3997 },
    { name: 'Granger',        lat: 41.7406, lng: -86.1300 },
    { name: 'Seymour',        lat: 38.9584, lng: -85.8900 },
    { name: 'Shelbyville',    lat: 39.5214, lng: -85.7769 },
    { name: 'Madison',        lat: 38.7359, lng: -85.3794 },
    { name: 'Vincennes',      lat: 38.6773, lng: -87.5286 },
    { name: 'Logansport',     lat: 40.7542, lng: -86.3578 },
    { name: 'Marion',         lat: 40.5584, lng: -85.6591 },
    { name: 'Upland',         lat: 40.4609, lng: -85.4983 },
    { name: 'Huntington',     lat: 40.8831, lng: -85.4972 },
    { name: 'Wabash',         lat: 40.7978, lng: -85.8217 },
    { name: 'Connersville',   lat: 39.6414, lng: -85.1408 },
    { name: 'Greencastle',    lat: 39.6447, lng: -86.8647 },
    { name: 'Martinsville',   lat: 39.4281, lng: -86.4286 },
    { name: 'Bedford',        lat: 38.8612, lng: -86.4875 },
    { name: 'Jasper',         lat: 38.3912, lng: -86.9311 },
    { name: 'Washington',     lat: 38.6598, lng: -87.1731 },
    { name: 'Princeton',      lat: 38.3556, lng: -87.5680 },
    { name: 'Crawfordsville', lat: 40.0412, lng: -86.8997 },
    { name: 'Frankfort',      lat: 40.2795, lng: -86.5133 },
    { name: 'Peru',           lat: 40.7528, lng: -86.0694 },
    { name: 'Rochester',      lat: 41.0645, lng: -86.2186 },
    { name: 'Warsaw',         lat: 41.2408, lng: -85.8519 },
    { name: 'Plymouth',       lat: 41.3439, lng: -86.3086 },
    { name: 'Scottsburg',     lat: 38.6859, lng: -85.7747 },
    { name: 'New Castle',     lat: 39.9295, lng: -85.3705 },
    { name: 'Greenfield',     lat: 39.7870, lng: -85.7697 },
  ],
};

// ── Google Places helpers ─────────────────────────────────────────────────────
interface PlaceResult {
  place_id: string;
  name: string;
  vicinity: string;
  geometry: { location: { lat: number; lng: number } };
}

async function nearbySearch(lat: number, lng: number, pageToken?: string): Promise<{ results: PlaceResult[]; next_page_token?: string; status: string }> {
  const params = new URLSearchParams({
    location: `${lat},${lng}`,
    radius: String(SEARCH_RADIUS_METERS),
    type: 'cafe',
    key: GOOGLE_API_KEY!,
    ...(pageToken ? { pagetoken: pageToken } : {}),
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/place/nearbysearch/json?${params}`);
  return res.json() as any;
}

async function getPlaceDetails(placeId: string) {
  const params = new URLSearchParams({
    place_id: placeId,
    fields: 'formatted_address,formatted_phone_number,website,address_components',
    key: GOOGLE_API_KEY!,
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${params}`);
  const data: any = await res.json();
  return data.result;
}

function extractComponent(components: any[], type: string): string {
  return components?.find((c: any) => c.types.includes(type))?.long_name ?? '';
}

async function seedCity(cityName: string, lat: number, lng: number): Promise<{ inserted: number; skipped: number }> {
  const allPlaces: PlaceResult[] = [];
  let pageToken: string | undefined;
  let page = 1;

  do {
    if (pageToken) await new Promise(r => setTimeout(r, 2000));
    const data = await nearbySearch(lat, lng, pageToken);
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') break;
    allPlaces.push(...data.results);
    pageToken = data.next_page_token;
    page++;
  } while (pageToken && page <= 3);

  const localPlaces = allPlaces.filter(p => !isChainOrIrrelevant(p.name));
  let inserted = 0;
  let skipped = 0;

  for (const place of localPlaces) {
    try {
      const details = await getPlaceDetails(place.place_id);
      await new Promise(r => setTimeout(r, 100));

      const components = details?.address_components ?? [];
      const city = extractComponent(components, 'locality') || cityName;
      const state = extractComponent(components, 'administrative_area_level_1');
      const address = details?.formatted_address ?? place.vicinity;

      const { error } = await supabase.from('coffee_shops').upsert({
        name: place.name,
        address,
        city,
        state,
        lat: place.geometry.location.lat,
        lng: place.geometry.location.lng,
        google_place_id: place.place_id,
        phone: details?.formatted_phone_number ?? null,
        website: details?.website ?? null,
        is_chain: false,
      }, { onConflict: 'google_place_id', ignoreDuplicates: true });

      if (error) { skipped++; }
      else { inserted++; }
    } catch { skipped++; }
  }

  return { inserted, skipped };
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const stateIdx = args.indexOf('--state');

  if (stateIdx === -1) {
    console.error('Usage: npx tsx scripts/seed-state.ts --state indiana');
    console.error('Available states:', Object.keys(STATES).join(', '));
    process.exit(1);
  }

  const stateKey = args[stateIdx + 1].toLowerCase();
  const cities = STATES[stateKey];

  if (!cities) {
    console.error(`❌ Unknown state "${stateKey}". Available: ${Object.keys(STATES).join(', ')}`);
    process.exit(1);
  }

  console.log(`\n🗺️  Seeding ${cities.length} cities in ${stateKey.toUpperCase()}...\n`);

  let totalInserted = 0;
  let totalSkipped = 0;

  for (let i = 0; i < cities.length; i++) {
    const { name, lat, lng } = cities[i];
    process.stdout.write(`[${i + 1}/${cities.length}] ${name}... `);
    const { inserted, skipped } = await seedCity(name, lat, lng);
    process.stdout.write(`✓ ${inserted} added, ${skipped} skipped\n`);
    totalInserted += inserted;
    totalSkipped += skipped;
    // Pause between cities to be gentle with the API
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log(`\n🎉 Indiana seeding complete!`);
  console.log(`   ☕ ${totalInserted} shops added`);
  console.log(`   ⚠️  ${totalSkipped} skipped (duplicates or errors)`);
}

main().catch(console.error);
