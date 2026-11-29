// Google Maps loading, stadium lookup and start-point search.
import { START_DISTANCE, START_TOLERANCE, ARRIVED_DISTANCE, parseStreetViewUrl } from './logic.js';

// Easy-route check for a start point.
const ROUTE_ARROW_ANGLE = 70; // an arrow within 70° of the ground's direction
const ROUTE_CHECKPOINTS = [0.2, 0.4, 0.6, 0.8]; // share of the way to the ground
const ROUTE_GAP_RADIUS = 120; // street imagery within 120 m of each checkpoint

let loading = null;

/** Load the Maps JavaScript API once. Resolves with window.google. */
export function loadGoogleMaps(key, language = 'en') {
  if (window.google?.maps?.StreetViewPanorama) return Promise.resolve(window.google);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    window.__rttsMapsReady = () => resolve(window.google);
    window.gm_authFailure = () => {
      window.dispatchEvent(new CustomEvent('rtts:auth-failure'));
    };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&libraries=geometry&language=${language === 'he' ? 'iw' : 'en'}&callback=__rttsMapsReady`;
    s.async = true;
    s.onerror = () => reject(new Error('Could not load Google Maps.'));
    document.head.appendChild(s);
  });
  return loading;
}

const GEO_CACHE_KEY = 'rtts:stadiums:v1';
function readCache() {
  try { return JSON.parse(localStorage.getItem(GEO_CACHE_KEY)) || {}; } catch { return {}; }
}
function writeCache(cache) {
  try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache)); } catch { /* private mode */ }
}

/**
 * Where is the stadium? Asks the geocoder for "<stadium>, <city>" and trusts it
 * only if it lands within 3 km of the coordinates in clubs.js. Any failure
 * (Geocoding API not enabled, no result) falls back to clubs.js.
 */
export async function stadiumLocation(google, club) {
  const fallback = new google.maps.LatLng(club.lat, club.lng);
  const cache = readCache();
  if (cache[club.id]) return new google.maps.LatLng(cache[club.id].lat, cache[club.id].lng);
  try {
    const geocoder = new google.maps.Geocoder();
    const { results } = await geocoder.geocode({ address: `${club.stadium}, ${club.city}` });
    const loc = results?.[0]?.geometry?.location;
    if (loc && google.maps.geometry.spherical.computeDistanceBetween(loc, fallback) < 3000) {
      cache[club.id] = { lat: loc.lat(), lng: loc.lng() };
      writeCache(cache);
      return loc;
    }
  } catch {
    // Geocoding API off or quota hit: use clubs.js.
  }
  return fallback;
}

/**
 * Find an outdoor Street View panorama about START_DISTANCE from the stadium.
 * Tries random compass bearings until one lands 0.8–1.2 km out.
 * Returns { pano, position, heading } or null.
 */
export async function findStart(google, stadium, { tries = 16, rand = Math.random, distance = START_DISTANCE } = {}) {
  const tolerance = Math.round(distance * (START_TOLERANCE / START_DISTANCE));
  const sv = new google.maps.StreetViewService();
  const { computeOffset, computeDistanceBetween, computeHeading } = google.maps.geometry.spherical;
  const SVS = google.maps.StreetViewSource || {};
  // Prefer Google's own car imagery (no user photos, no interiors). If this
  // browser's Maps version doesn't know that option, fall back to OUTDOOR.
  const passes = [];
  if (SVS.GOOGLE) passes.push({ sources: [SVS.GOOGLE] });
  passes.push({ source: SVS.OUTDOOR }); // backup pass, still needs arrows
  const offset = Math.floor(rand() * 360);
  const log = [];
  let fallback = null;
  for (let n = 0; n < passes.length * tries; n++) {
    const sourceOptions = passes[Math.floor(n / tries)];
    const i = n % tries;
    const bearing = (offset + i * 137.5) % 360; // golden-angle spread
    const target = computeOffset(stadium, distance, bearing);
    try {
      const { data } = await sv.getPanorama({
        location: target,
        radius: Math.round(distance / 4),
        preference: google.maps.StreetViewPreference.NEAREST,
        ...sourceOptions,
      });
      const position = data?.location?.latLng;
      if (!position) { log.push('no position'); continue; }
      if (!isWalkableStreet(data)) { log.push('no arrows'); continue; }
      const d = computeDistanceBetween(position, stadium);
      if (Math.abs(d - distance) > tolerance) { log.push(`at ${Math.round(d)} m`); continue; }
      const toStadium = computeHeading(position, stadium);
      // An easy route: an arrow roughly towards the ground, and street imagery
      // all along the way there. Keep the first walkable spot as a fallback.
      const route = await easyRoute(google, sv, data, position, stadium, sourceOptions);
      if (!route.ok) {
        log.push(route.why);
        if (!fallback) fallback = { pano: data.location.pano, position, heading: (toStadium + 90 + rand() * 180) % 360 };
        continue;
      }
      // Face roughly away from or across the ground, never straight at it.
      const heading = (toStadium + 90 + rand() * 180) % 360;
      return { pano: data.location.pano, position, heading };
    } catch (err) {
      log.push(err?.code || err?.message || 'error');
    }
  }
  if (fallback) {
    console.info('[findStart] no start with an easy route, using a walkable one:', log.join(', '));
    return fallback;
  }
  console.info('[findStart] no start found:', log.join(', '));
  return null;
}

/** True if one of the arrows points within `maxDiff` degrees of the bearing. */
export function pointsToward(links, bearing, maxDiff = ROUTE_ARROW_ANGLE) {
  return (links || []).some((l) => {
    const diff = Math.abs((((l.heading - bearing) % 360) + 540) % 360 - 180);
    return diff <= maxDiff;
  });
}

/**
 * Is there an easy walk from this spot to the ground? Checks that the first
 * arrow can take you towards it, and that there is street imagery near the
 * straight line every 200 m (looked up in parallel, so it's quick).
 */
async function easyRoute(google, sv, data, position, stadium, sourceOptions) {
  const { computeOffset, computeDistanceBetween, computeHeading } = google.maps.geometry.spherical;
  const bearing = computeHeading(position, stadium);
  if (!pointsToward(data.links, bearing)) return { ok: false, why: 'no arrow towards the ground' };
  const total = computeDistanceBetween(position, stadium);
  const marks = ROUTE_CHECKPOINTS.map((f) => Math.round(f * total)).filter((m) => m < total - ARRIVED_DISTANCE);
  const checks = marks.map(async (m) => {
    try {
      const { data: d } = await sv.getPanorama({
        location: computeOffset(position, m, bearing),
        radius: ROUTE_GAP_RADIUS,
        preference: google.maps.StreetViewPreference.NEAREST,
        ...sourceOptions,
      });
      return (d?.links || []).length >= 1;
    } catch { return false; }
  });
  const results = await Promise.all(checks);
  const gap = results.indexOf(false);
  return gap === -1 ? { ok: true } : { ok: false, why: `no street at ${marks[gap]} m` };
}

/**
 * A start must be a street you can walk along: at least one arrow (link) to
 * the next panorama. Photo spheres and indoor panoramas have none.
 */
export function isWalkableStreet(data) {
  return (data?.links || []).length >= 1;
}

/** Turn a hand-picked Street View link into a start, if it parses. */
export function handpickedStart(google, entry) {
  const p = parseStreetViewUrl(entry.url);
  if (!p) return null;
  return {
    pano: p.pano,
    position: new google.maps.LatLng(p.lat, p.lng),
    heading: p.heading,
    pitch: p.pitch,
  };
}

/**
 * A street-level spot a few hundred metres from the stadium, looking at it.
 * Tries points around the ground on 8 bearings and takes the first Google
 * street panorama it finds. Returns { pano, heading } or null.
 */
// band: [min, max] metres from the centre the camera must stand (≈100 m from the stands for stage 6).
export async function findStadiumView(google, stadium, { dists = [180, 300], offset = 0, needLinks = true, band = null, radius = 120 } = {}) {
  const sv = new google.maps.StreetViewService();
  const { computeOffset, computeHeading } = google.maps.geometry.spherical;
  const SVS = google.maps.StreetViewSource || {};
  const sourceOptions = SVS.GOOGLE ? { sources: [SVS.GOOGLE] } : { source: SVS.OUTDOOR };
  for (const dist of dists) {
    for (let k = 0; k < 360; k += 45) {
      const b = (offset + k) % 360;
      try {
        const { data } = await sv.getPanorama({
          location: computeOffset(stadium, dist, b),
          radius,
          preference: google.maps.StreetViewPreference.NEAREST,
          ...sourceOptions,
        });
        const pos = data?.location?.latLng;
        if (!pos || (needLinks && !isWalkableStreet(data))) continue;
        if (band) {
          const d = google.maps.geometry.spherical.computeDistanceBetween(pos, stadium);
          if (d < band[0] || d > band[1]) continue;
        }
        return { pano: data.location.pano, heading: computeHeading(pos, stadium), position: pos };
      } catch {
        // nothing on this side: try the next bearing
      }
    }
  }
  return null;
}
