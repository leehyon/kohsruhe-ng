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
