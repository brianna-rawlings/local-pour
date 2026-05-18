/**
 * Local Pour — Coffee Shop Seeder
 * Uses Google Places API to find independent coffee shops and loads them into Supabase.
 *
 * Usage:
 *   npx tsx scripts/seed-shops.ts --city "Austin, TX"
 *   npx tsx scripts/seed-shops.ts --city "Nashville, TN"
 *   npx tsx scripts/seed-shops.ts --lat 30.2672 --lng -97.7431
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

import { createClient } from '@supabase/supabase-js';

// ── Config ────────────────────────────────────────────────────────────────────
const GOOGLE_API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
// Use service role key to bypass RLS for seeding
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const SEARCH_RADIUS_METERS = 16000; // ~10 miles

if (!GOOGLE_API_KEY) { console.error('❌  Set GOOGLE_PLACES_API_KEY in your .env.local'); process.exit(1); }
if (!SUPABASE_URL || !SUPABASE_KEY) { console.error('❌  Supabase env vars missing from .env.local'); process.exit(1); }
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) { console.warn('⚠️  No SUPABASE_SERVICE_ROLE_KEY found — add it to .env.local to bypass RLS'); }

const supabase = createClient(SUPABASE_URL!, SUPABASE_KEY!);

// ── Chain blocklist (mirrors constants/chains.ts) ─────────────────────────────
const CHAIN_NAMES = new Set([
  'starbucks', 'dunkin', "dunkin' donuts", 'dunkin donuts', 'tim hortons',
  "tim horton's", "peet's coffee", 'peets coffee', 'caribou coffee',
  'coffee bean', 'the coffee bean', 'the coffee bean & tea leaf',
  'dutch bros', 'dutch bros coffee', 'panera', 'panera bread',
  "mcdonald's", 'mcdonalds', 'burger king', "wendy's", 'wendys',
  'taco bell', 'chick-fil-a', 'einstein bros', 'einstein bros bagels',
  "bruegger's", 'brueggers', 'second cup', 'costa coffee', 'caffe nero',
  'nero', "gloria jean's", 'gloria jeans', "it's a grind", 'its a grind',
  'biggby coffee', 'biggby', "scooter's coffee", 'scooters coffee',
  'human bean', 'the human bean', 'black rock coffee', 'black rock coffee bar',
  'seven brew', '7 brew', 'coffee beanery', 'bad ass coffee',
  'bad ass coffee of hawaii', "aroma joe's", 'aroma joes',
  "ziggi's coffee", 'ziggis coffee',
]);

function isChain(name: string): boolean {
  const lower = name.toLowerCase().trim();
  // exact match
  if (CHAIN_NAMES.has(lower)) return true;
  // starts-with match to catch "Starbucks Reserve", "Dunkin #1234" etc.
  for (const chain of CHAIN_NAMES) {
    if (lower.startsWith(chain)) return true;
  }
  return false;
}

// ── Google Places helpers ─────────────────────────────────────────────────────
interface PlaceResult {
  place_id: string;
  name: string;
  vicinity: string;
  geometry: { location: { lat: number; lng: number } };
}

interface NearbySearchResponse {
  results: PlaceResult[];
  next_page_token?: string;
  status: string;
}

interface PlaceDetailsResponse {
  result: {
    formatted_address?: string;
    formatted_phone_number?: string;
    website?: string;
    address_components?: { long_name: string; types: string[] }[];
  };
  status: string;
}

async function nearbySearch(lat: number, lng: number, pageToken?: string): Promise<NearbySearchResponse> {
  const params = new URLSearchParams({
    location: `${lat},${lng}`,
    radius: String(SEARCH_RADIUS_METERS),
    type: 'cafe',
    key: GOOGLE_API_KEY!,
    ...(pageToken ? { pagetoken: pageToken } : {}),
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/place/nearbysearch/json?${params}`);
  return res.json() as Promise<NearbySearchResponse>;
}

async function getPlaceDetails(placeId: string): Promise<PlaceDetailsResponse['result']> {
  const params = new URLSearchParams({
    place_id: placeId,
    fields: 'formatted_address,formatted_phone_number,website,address_components',
    key: GOOGLE_API_KEY!,
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${params}`);
  const data = await res.json() as PlaceDetailsResponse;
  return data.result;
}

async function geocodeCity(city: string): Promise<{ lat: number; lng: number }> {
  const params = new URLSearchParams({ address: city, key: GOOGLE_API_KEY! });
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params}`);
  const data = await res.json() as any;
  if (!data.results?.[0]) throw new Error(`Could not geocode: ${city}`);
  return data.results[0].geometry.location;
}

function extractComponent(components: { long_name: string; types: string[] }[], type: string): string {
  return components?.find(c => c.types.includes(type))?.long_name ?? '';
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  let lat: number | undefined;
  let lng: number | undefined;
  let cityLabel = '';

  const cityIdx = args.indexOf('--city');
  const latIdx = args.indexOf('--lat');
  const lngIdx = args.indexOf('--lng');

  if (cityIdx !== -1) {
    const city = args[cityIdx + 1];
    cityLabel = city;
    console.log(`📍 Geocoding "${city}"...`);
    const coords = await geocodeCity(city);
    lat = coords.lat;
    lng = coords.lng;
    console.log(`   → ${lat}, ${lng}`);
  } else if (latIdx !== -1 && lngIdx !== -1) {
    lat = parseFloat(args[latIdx + 1]);
    lng = parseFloat(args[lngIdx + 1]);
    cityLabel = `${lat}, ${lng}`;
  } else {
    console.error('Usage: npx tsx scripts/seed-shops.ts --city "Austin, TX"');
    process.exit(1);
  }

  // Collect all results (up to 3 pages = 60 places)
  const allPlaces: PlaceResult[] = [];
  let pageToken: string | undefined;
  let page = 1;

  do {
    if (pageToken) await new Promise(r => setTimeout(r, 2000)); // Google requires delay between pages
    console.log(`\n🔍 Fetching page ${page} from Google Places...`);
    const data = await nearbySearch(lat!, lng!, pageToken);

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      console.error(`❌ Google Places error: ${data.status}`);
      break;
    }

    allPlaces.push(...data.results);
    pageToken = data.next_page_token;
    page++;
  } while (pageToken && page <= 3);

  console.log(`\n✅ Found ${allPlaces.length} total places from Google`);

  // Filter chains
  const localPlaces = allPlaces.filter(p => !isChain(p.name));
  const filtered = allPlaces.length - localPlaces.length;
  console.log(`🚫 Filtered out ${filtered} chain(s)`);
  console.log(`☕ ${localPlaces.length} independent shops to process`);

  let inserted = 0;
  let skipped = 0;

  for (const place of localPlaces) {
    try {
      // Get full details for address/phone/website
      const details = await getPlaceDetails(place.place_id);
      await new Promise(r => setTimeout(r, 100)); // be gentle with the API

      const components = details.address_components ?? [];
      const city = extractComponent(components, 'locality') ||
                   extractComponent(components, 'sublocality') ||
                   cityLabel.split(',')[0].trim();
      const state = extractComponent(components, 'administrative_area_level_1');
      const address = details.formatted_address ?? place.vicinity;

      const { error } = await supabase.from('coffee_shops').upsert({
        name: place.name,
        address,
        city,
        state,
        lat: place.geometry.location.lat,
        lng: place.geometry.location.lng,
        google_place_id: place.place_id,
        phone: details.formatted_phone_number ?? null,
        website: details.website ?? null,
        is_chain: false,
      }, { onConflict: 'google_place_id', ignoreDuplicates: true });

      if (error) {
        console.warn(`  ⚠️  ${place.name}: ${error.message}`);
        skipped++;
      } else {
        console.log(`  ✓  ${place.name} — ${city}, ${state}`);
        inserted++;
      }
    } catch (e: any) {
      console.warn(`  ⚠️  ${place.name}: ${e.message}`);
      skipped++;
    }
  }

  console.log(`\n🎉 Done! ${inserted} shops added, ${skipped} skipped.`);
}

main().catch(console.error);
