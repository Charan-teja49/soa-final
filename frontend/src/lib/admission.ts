import {isMovie,defaultMoviePricing} from './experience';
import type { AdmissionType, EventRecord, Hold, Booking, ZoneDefinition } from './demo-store';

export const admissionDescription = (type: AdmissionType) => type === 'STANDING' ? 'Standing · no assigned seat' : 'Seated · first come, first served';
export function getBookingQuantity(record: Pick<Hold | Booking, 'seatIds' | 'zoneItems'>): number {
  return record.zoneItems?.length ? record.zoneItems.reduce((sum, item) => sum + item.quantity, 0) : record.seatIds.length;
}
export function formatAdmissionSummary(record: Pick<Hold | Booking, 'seatIds' | 'zoneItems'>): string {
  return record.zoneItems?.length ? record.zoneItems.map(item => `${item.zoneName} × ${item.quantity}`).join(' · ') : record.seatIds.join(', ');
}
export function getHoldSubtotal(hold: Hold): number {
  if (Number.isFinite(hold.subtotal)) return hold.subtotal!;
  return hold.zoneItems?.reduce((sum, item) => sum + item.total, 0) || 0;
}
export function validateZones(zones: ZoneDefinition[] | undefined, venueCapacity: number): void {
  if (!Array.isArray(zones) || zones.length < 1 || zones.length > 12) throw new Error('Add between 1 and 12 pass zones.');
  if (!Number.isInteger(venueCapacity) || venueCapacity < 1 || venueCapacity > 50000) throw new Error('Enter a valid total venue capacity (1–50,000).');
  const names = new Set<string>(), ids = new Set<string>();
  let total = 0;
  const areas=new Map<string,ZoneDefinition>();
  for (const zone of zones) {
    const name = zone.name.trim().toLowerCase();
    if (!name || zone.name.trim().length > 60) throw new Error('Give every zone a name of 1–60 characters.');
    if (names.has(name)) throw new Error('Each zone needs a different name.');
    if (!zone.id || ids.has(zone.id)) throw new Error('Each zone needs a unique identifier.');
    if (!Number.isInteger(zone.price) || zone.price < 1 || zone.price > 100000) throw new Error('Zone prices must be whole rupees between ₹1 and ₹100,000.');
    if (!Number.isInteger(zone.capacity) || zone.capacity < 1 || zone.capacity > 50000) throw new Error('Zone capacities must be whole numbers between 1 and 50,000.');
    if (!['FIRST_COME_SEATED', 'STANDING'].includes(zone.admissionType)) throw new Error('Choose seated first-come or standing admission for every zone.');
    names.add(name); ids.add(zone.id);
    const shared=zone.sharedArea && areas.get(zone.sharedArea);
    if(shared && (shared.capacity!==zone.capacity || shared.admissionType!==zone.admissionType))throw new Error('Passes sharing an area must use the same capacity and admission type.');
    if(!shared)total+=zone.capacity;
    if(zone.sharedArea)areas.set(zone.sharedArea,zone);
  }
  if (total > venueCapacity) throw new Error(`Zone capacity (${total}) exceeds the venue limit (${venueCapacity}).`);
}
export function validateEventAdmission(event: EventRecord) {
  if(isMovie(event)){
    if(event.admissionMode!=='RESERVED_SEATING')throw new Error('Movies require numbered cinema seats.');
    const prices=event.moviePricing || defaultMoviePricing;
    if([prices.Classic,prices.Prime,prices.Recliner].some(price=>!Number.isInteger(price)||price<1||price>100000))throw new Error('Enter valid cinema ticket prices in whole rupees.');
  }else{
    if(event.admissionMode!=='ZONE_PASSES')throw new Error('Live events require zone passes with first-come seating or standing admission.');
    validateZones(event.zones,event.venueCapacity || 0);
  }
}


