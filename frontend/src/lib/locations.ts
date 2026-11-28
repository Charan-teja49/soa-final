export type Coordinates = { latitude: number; longitude: number };
export const DEFAULT_CITIES = ['Hyderabad','Bengaluru','Mumbai','Chennai','Delhi','Vijayawada','Guntur'];
export function validCoordinates(point: Partial<Coordinates>): point is Coordinates {
  return Number.isFinite(point.latitude) && Number.isFinite(point.longitude) && Math.abs(point.latitude!) <= 90 && Math.abs(point.longitude!) <= 180;
}
export function distanceKm(from: Coordinates, to: Coordinates): number {
  if (!validCoordinates(from) || !validCoordinates(to)) throw new Error('Invalid coordinates');
  const r = (n: number) => n * Math.PI / 180;
  const a = Math.sin(r(to.latitude-from.latitude)/2)**2 + Math.cos(r(from.latitude))*Math.cos(r(to.latitude))*Math.sin(r(to.longitude-from.longitude)/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0,1-a)));
}
export function mapUrl(venue: {venue:string;address:string;city:string;latitude?:number;longitude?:number}, directions=false): string {
  const destination = validCoordinates(venue) ? `${venue.latitude},${venue.longitude}` : `${venue.venue}, ${venue.address}, ${venue.city}, India`;
  const url = new URL(directions ? 'https://www.google.com/maps/dir/' : 'https://www.google.com/maps/search/');
  url.searchParams.set('api','1'); url.searchParams.set(directions?'destination':'query',destination);
  if(directions) url.searchParams.set('travelmode','driving');
  return url.toString();
}
export function validateVenue(input: {city:string;venue:string;address:string;latitude?:number;longitude?:number}) {
  if(!input.city.trim() || !input.venue.trim() || !input.address.trim()) throw new Error('City, venue and address are required.');
  if(input.city.length>100 || input.venue.length>180 || input.address.length>500) throw new Error('Location details are too long.');
  if((input.latitude!==undefined || input.longitude!==undefined) && !validCoordinates(input)) throw new Error('Enter both valid latitude (-90 to 90) and longitude (-180 to 180).');
}
