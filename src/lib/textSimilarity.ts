/**
 * Lightweight bilingual (English + Roman Urdu) civic keyword normalization
 * for transparent duplicate matching — zero external API calls needed.
 */

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'this', 'that', 'from', 'have', 'has',
  'are', 'was', 'were', 'been', 'into', 'onto', 'over', 'out', 'all', 'our',
  'hai', 'hain', 'hua', 'hui', 'ke', 'ki', 'ka', 'ko', 'se', 'par', 'pe',
  'bahar', 'andar', 'mein', 'main', 'aur', 'bohat', 'bhi', 'tha', 'thi',
  'gaya', 'gayi', 'kar', 'raha', 'rahi', 'waha', 'yaha', 'ek', 'kafi',
]);

const SYNONYM_MAP: Record<string, string> = {
  // Garbage / waste
  kachra: 'garbage',
  koora: 'garbage',
  kura: 'garbage',
  waste: 'garbage',
  trash: 'garbage',
  litter: 'garbage',
  rubbish: 'garbage',
  dump: 'garbage',
  dumped: 'garbage',
  dumping: 'garbage',
  bags: 'garbage',
  bin: 'bin',
  dustbin: 'bin',
  overflowing: 'overflow',
  overflow: 'overflow',
  pile: 'pile',
  heap: 'pile',
  jama: 'pile',
  dher: 'pile',

  // Roads / potholes
  gaddha: 'pothole',
  gadda: 'pothole',
  gadhay: 'pothole',
  crater: 'pothole',
  potholes: 'pothole',
  pothole: 'pothole',
  asphalt: 'road',
  sarak: 'road',
  road: 'road',
  street: 'road',
  broken: 'damaged',
  cracked: 'damaged',
  damaged: 'damaged',
  toota: 'damaged',
  tooti: 'damaged',

  // Footpaths / debris
  malba: 'debris',
  rubble: 'debris',
  bricks: 'debris',
  gravel: 'debris',
  sand: 'debris',
  construction: 'debris',
  debris: 'debris',
  sidewalk: 'footpath',
  walkway: 'footpath',
  footpath: 'footpath',
  pedestrian: 'footpath',
  raasta: 'footpath',
  rasta: 'footpath',
  blocked: 'blocked',
  blocking: 'blocked',
  band: 'blocked',
  obstructing: 'blocked',

  // Drainage / sewage
  gutter: 'drainage',
  nala: 'drainage',
  naala: 'drainage',
  drain: 'drainage',
  drains: 'drainage',
  drainage: 'drainage',
  sewage: 'sewage',
  sewer: 'sewage',
  wastewater: 'sewage',
  ganda: 'sewage',
  pani: 'water',
  water: 'water',
  stagnant: 'standing',
  standing: 'standing',
  pooling: 'standing',
  clogged: 'blocked',
  choked: 'blocked',

  // Sensitive landmarks
  school: 'school',
  madrasa: 'school',
  college: 'school',
  gate: 'gate',
  entrance: 'gate',
  hospital: 'clinic',
  clinic: 'clinic',
  dispensary: 'clinic',
  aspatal: 'clinic',
  market: 'market',
  bazaar: 'market',
  masjid: 'mosque',
  mosque: 'mosque',
  park: 'park',
};

export function extractCivicTokens(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

  const normalized = new Set<string>();
  for (const token of cleaned) {
    normalized.add(SYNONYM_MAP[token] ?? token);
  }
  return Array.from(normalized);
}

export interface TextOverlapResult {
  score: number; // 0..1
  sharedTerms: string[];
}

/**
 * Computes normalized keyword overlap between two English/Roman Urdu descriptions.
 */
export function computeCivicTextOverlap(a: string, b: string): TextOverlapResult {
  const tokensA = extractCivicTokens(a);
  const tokensB = extractCivicTokens(b);
  if (tokensA.length === 0 || tokensB.length === 0) {
    return { score: 0, sharedTerms: [] };
  }

  const setB = new Set(tokensB);
  const sharedTerms = tokensA.filter((t) => setB.has(t));
  const unionSize = new Set([...tokensA, ...tokensB]).size;

  // Favor smaller-set recall because short citizen notes (e.g. "Clinic kachra")
  // are compared against longer existing descriptions.
  const jaccard = sharedTerms.length / Math.max(1, unionSize);
  const recall = sharedTerms.length / Math.max(1, Math.min(tokensA.length, tokensB.length));
  const blended = Math.min(1, jaccard * 0.25 + recall * 0.75);

  return {
    score: Number(blended.toFixed(3)),
    sharedTerms: sharedTerms.slice(0, 5),
  };
}
