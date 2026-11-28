import type {EventRecord,ZoneDefinition} from './demo-store';

export const isMovie = (event: Pick<EventRecord,'category'>) => event.category === 'Movies';
export const defaultMoviePricing = {Classic:180,Prime:250,Recliner:400};
export function eventZones(event: Pick<EventRecord,'id'|'price'|'venueCapacity'|'category'>): ZoneDefinition[] {
  const capacity=Math.max(1,event.venueCapacity || 96), base=Math.max(1,Math.round(event.price));
  if(capacity<3)return [{id:`${event.id}-general`,name:'General admission',price:base,capacity,admissionType:'FIRST_COME_SEATED'}];
  const gold=Math.max(1,Math.floor(capacity*.25)),silver=Math.max(1,Math.floor(capacity*.4));
  return [
    {id:`${event.id}-gold`,name:'Gold',price:Math.max(base,Math.round(base*2.3/100)*100),capacity:gold,admissionType:'FIRST_COME_SEATED',description:'Admission to the Gold seated section. Choose an available chair on arrival.'},
    {id:`${event.id}-silver`,name:'Silver',price:Math.max(base,Math.round(base*1.6/100)*100),capacity:silver,admissionType:'FIRST_COME_SEATED',description:'Admission to the Silver seated section. Seating is first come, first served.'},
    {id:`${event.id}-general`,name:'General standing',price:base,capacity:capacity-gold-silver,admissionType:'STANDING',description:'Standing access to the general section. No chair or seat number is included.'},
  ];
}
export function concertShowcaseZones(id:string): ZoneDefinition[] {
  return [
    {id:`${id}-platinum`,name:'Platinum',price:5000,capacity:12,admissionType:'FIRST_COME_SEATED',description:'Premium seated zone. Choose your chair on arrival; no numbered seat is reserved.'},
    {id:`${id}-gold`,name:'Gold',price:3500,capacity:24,admissionType:'FIRST_COME_SEATED',description:'Gold seated zone with first-come, first-served seating within the section.'},
    {id:`${id}-silver`,name:'Silver',price:2500,capacity:36,admissionType:'FIRST_COME_SEATED',description:'Silver seated zone. Arrive early if your group would like to sit together.'},
    {id:`${id}-standing`,name:'General standing',price:1500,capacity:24,admissionType:'STANDING',description:'Standing-only admission. A chair is not included.'},
  ];
}
export function normalizeExperience(event:EventRecord):EventRecord {
  if(isMovie(event))return {...event,admissionMode:'RESERVED_SEATING',zones:undefined,moviePricing:event.moviePricing || {...defaultMoviePricing},price:Math.min(...Object.values(event.moviePricing || defaultMoviePricing))};
  const zones=event.zones?.length?event.zones:eventZones(event);
  return {...event,admissionMode:'ZONE_PASSES',venueCapacity:event.venueCapacity || 96,zones,price:Math.min(...zones.map(zone=>zone.price))};
}
