/** What the home-page Footprints map shows. Places live in content/footprints/places.json. */
export interface FootprintVisit {
  date: string;
  note?: string;
}

export interface FootprintPlace {
  name: string;
  lng: number;
  lat: number;
  visits: FootprintVisit[];
}

function dms(value: number, positive: string, negative: string) {
  const hemisphere = value < 0 ? negative : positive;
  const absolute = Math.abs(value);
  const totalMinutes = (absolute - Math.floor(absolute)) * 60;
  const minutes = Math.floor(totalMinutes);
  const seconds = (totalMinutes - minutes) * 60;
  return `${String(Math.floor(absolute)).padStart(2, '0')}°${String(minutes).padStart(2, '0')}′${seconds.toFixed(1)}″${hemisphere}`;
}

const ORIGIN_LAT = 30.053693;
const ORIGIN_LNG = 118.857848;

/** Hometown origin shared by the CRT origin easter egg and its map link. */
export const HOMETOWN_ORIGIN = {
  name: 'Putuo, Shanghai',
  lat: ORIGIN_LAT,
  lng: ORIGIN_LNG,
  degrees: `${dms(ORIGIN_LAT, 'N', 'S')} ${dms(ORIGIN_LNG, 'E', 'W')}`,
  decimal: `${ORIGIN_LAT.toFixed(6)}, ${ORIGIN_LNG.toFixed(6)}`,
} as const;
