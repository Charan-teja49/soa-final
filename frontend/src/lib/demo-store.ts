import {eventStart} from './event-lifecycle';
import {isMovie,normalizeExperience,concertShowcaseZones,defaultMoviePricing} from './experience';
import {eventBookable} from './event-lifecycle';
import {validateDemoPayment, type DemoPaymentDetails} from './demo-payment';
import type {PaymentMethod} from './payment-methods';
import { DEFAULT_CITIES, validateVenue } from './locations';
import { useSyncExternalStore } from 'react';
import {validateEventAdmission} from './admission';

/** Browser-only demonstration. Never use this adapter as a production authority. */
export const DEMO_MODE = true;
export type AdmissionMode = 'RESERVED_SEATING' | 'ZONE_PASSES';
export type AdmissionType = 'FIRST_COME_SEATED' | 'STANDING';
export type ZoneDefinition = { sharedArea?: string; description?: string; id: string; name: string; price: number; capacity: number; admissionType: AdmissionType };
export type ZoneAvailability = ZoneDefinition & { available: number; held: number; sold: number };
export type ZoneSelection = { zoneId: string; quantity: number };
export type ZoneBookingItem = { zoneId: string; zoneName: string; admissionType: AdmissionType; quantity: number; unitPrice: number; total: number };
export type EventRecord = {
  id: string; title: string; subtitle?: string; category: string; city: string; createdAt?: number;
  venue: string; address: string; latitude?: number; longitude?: number; venueId?: string; date: string; time: string; duration: string;
  language: string; age: string; price: number; image: string; accent: string;
  status: 'ON_SALE' | 'SOLD_OUT' | 'CANCELLED' | 'DRAFT'; description: string;
  admissionMode?: AdmissionMode; zones?: ZoneDefinition[]; venueCapacity?: number;
  moviePricing?: {Classic:number;Prime:number;Recliner:number}; screen?:string; movieFormat?: '2D'|'3D'; popularity?: number;
};
export type User = { id: string; name: string; email: string; role: 'CUSTOMER' | 'EVENT_MANAGER' | 'ADMIN' };
export type Seat = {
  id: string; row: string; number: number; tier: 'Classic' | 'Prime' | 'Recliner' | 'VIP' | 'Premium' | 'Standard'; price: number;
  status: 'available' | 'sold' | 'held' | 'mine'; accessible: boolean;
};
export type Hold = { id: string; eventId: string; seatIds: string[]; expiresAt: number; userId: string; admissionMode?: AdmissionMode; zoneItems?: ZoneBookingItem[]; subtotal?: number; fee?: number; tax?: number; total?: number };
export type Booking = {
  id: string; eventId: string; seatIds: string[]; createdAt: number; total: number;
  status: 'CONFIRMED' | 'CANCELLED'; userId: string; ticketCode: string;
  paymentMethod?: PaymentMethod; paymentStatus?: string; refundStatus?: string; refundAmount?: number; refundPolicyVersion?: 1; holdId?: string; contactName?: string; contactEmail?: string;
  admissionMode?: AdmissionMode; zoneItems?: ZoneBookingItem[]; subtotal?: number; fee?: number; tax?: number;
};
export type EventReview = {rating:number;comment:string;updatedAt:string};
export type EventReviews = {averageRating:number;reviewCount:number;eligible:boolean;myReview?:EventReview|null;reviews:EventReview[]};

const image = (id: string, width = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
export const seedEvents: EventRecord[] = [
  { id: 'afterglow', title: 'Afterglow Music Festival', subtitle: 'One night. A thousand memories.', category: 'Music', city: 'Hyderabad', venue: 'The Open Grounds', address: 'Financial District, Gachibowli, Hyderabad', date: '2026-11-14', time: '6:00 PM', duration: '5 hours', language: 'English, Hindi', age: '18+', price: 1499, image: image('photo-1470229722913-7c0e2dbbafd3'), accent: '#e3b34d', status: 'ON_SALE', description: 'Follow the lights into an unforgettable open-air celebration. Discover independent artists, soaring electronic sets, great food, and the kind of moments you will talk about all year. An original, fictional StageFront showcase event.' },
  { id: 'midnight-echoes', title: 'Midnight Echoes', subtitle: 'An intimate indie experience', category: 'Music', city: 'Bengaluru', venue: 'The Sound Room', address: 'Indiranagar, Bengaluru', date: '2026-11-21', time: '7:00 PM', duration: '3 hours', language: 'English, Hindi', age: '16+', price: 899, image: image('photo-1501386761578-eac5c94b800a'), accent: '#a471d9', status: 'ON_SALE', description: 'A carefully curated evening of independent music, soulful vocals, and new discoveries. Get closer to the music in an intimate venue designed for listening. This is a fictional demo event.' },
  { id: 'laugh-lines', title: 'Laugh Lines: Live', subtitle: 'Your weekend, upgraded.', category: 'Comedy', city: 'Hyderabad', venue: 'The Comedy House', address: 'Jubilee Hills, Hyderabad', date: '2026-11-07', time: '8:00 PM', duration: '90 minutes', language: 'English, Hindi', age: '18+', price: 499, image: image('photo-1585699324551-f6c309eedeca'), accent: '#eb805c', status: 'ON_SALE', description: 'Leave the group chat behind for a night of sharp observations, spontaneous crowd work, and big laughs with a fictional lineup of fresh voices. Arrive 30 minutes before showtime.' },
  { id: 'court-side', title: 'Courtside: City Finals', subtitle: 'Feel every point.', category: 'Sports', city: 'Hyderabad', venue: 'Deccan Indoor Arena', address: 'Gachibowli Sports Complex, Hyderabad', date: '2026-11-15', time: '5:00 PM', duration: '3 hours', language: 'English', age: 'All ages', price: 799, image: image('photo-1546519638-68e109498ffc'), accent: '#94b6dd', status: 'ON_SALE', description: 'Two city teams. One final. Experience the energy of live basketball with courtside action and a crowd that makes every basket count. A fictional showcase, with no affiliation to a professional league.' },
  { id: 'paper-moon', title: 'Under a Paper Moon', subtitle: 'A story that stays with you', category: 'Theatre', city: 'Mumbai', venue: 'The Little Stage', address: 'Bandra West, Mumbai', date: '2026-11-28', time: '7:30 PM', duration: '2 hours', language: 'English', age: '12+', price: 699, image: image('photo-1503095396549-807759245b35'), accent: '#ca7b94', status: 'ON_SALE', description: 'A tender, original stage story about chance meetings, missed trains, and finding your way home. Includes one interval. Fictional performance created for this StageFront demonstration.' },
  { id: 'colour-field', title: 'Colourfield Weekend', subtitle: 'Art, music & a little magic', category: 'Festivals', city: 'Hyderabad', venue: 'Lakeside Lawns', address: 'Gandipet, Hyderabad', date: '2026-11-22', time: '3:00 PM', duration: '7 hours', language: 'English, Telugu', age: 'All ages', price: 999, image: image('photo-1459749411175-04bf5292ceea'), accent: '#c5c47a', status: 'ON_SALE', description: 'A colourful afternoon that turns into a starlit evening. Explore installations, local makers, live music, and a thoughtfully selected food market. Children under five enter free with a ticketed adult. Fictional demo event.' },
  { id: 'clay-club', title: 'The Sunday Clay Club', subtitle: 'Make something with your hands', category: 'Workshops', city: 'Hyderabad', venue: 'Studio Earth', address: 'Banjara Hills, Hyderabad', date: '2026-11-08', time: '10:00 AM', duration: '2.5 hours', language: 'English, Telugu', age: '12+', price: 1299, image: image('photo-1493106641515-6b5631de4bb9'), accent: '#c09c81', status: 'ON_SALE', description: 'Slow down, get your hands messy, and learn the basics of hand-built pottery. All materials and kiln firing are included. Beginners welcome. A fictional workshop in the StageFront catalogue.' },
  { id: 'sunset-sessions', title: 'Sunset Sessions', subtitle: 'Golden hour sounds better live', category: 'Music', city: 'Chennai', venue: 'Bayfront Terrace', address: 'East Coast Road, Chennai', date: '2026-12-05', time: '4:30 PM', duration: '4 hours', language: 'English, Tamil', age: '16+', price: 1199, image: image('photo-1521337581100-8ca9a73a5f79'), accent: '#efae79', status: 'ON_SALE', description: 'Warm acoustic sounds meet ocean air at this relaxed open-air gathering. Discover fictional local artists as the sun goes down, with café favourites available at the venue.' },
  { id: 'weekend-roast', title: 'The Weekend Roast', subtitle: 'Bring your thick skin', category: 'Comedy', city: 'Delhi', venue: 'Black Box Social', address: 'Hauz Khas, New Delhi', date: '2026-11-13', time: '8:30 PM', duration: '90 minutes', language: 'Hindi, English', age: '18+', price: 599, image: image('photo-1516280440614-37939bbacd81'), accent: '#b98dca', status: 'ON_SALE', description: 'A fast-paced evening of playful roasts and irreverent storytelling. Contains mature language. This fictional comedy event does not feature real performers.' },
  { id: 'neon-nights', title: 'Neon Nights: Electronic', subtitle: 'Lose yourself in the sound', category: 'Music', city: 'Mumbai', venue: 'Warehouse 09', address: 'Lower Parel, Mumbai', date: '2026-12-12', time: '8:00 PM', duration: '5 hours', language: 'English', age: '21+', price: 1999, image: image('photo-1470225620780-dba8ba36b745'), accent: '#b18bdb', status: 'SOLD_OUT', description: 'Immersive lighting, forward-thinking electronic music, and a room full of energy. This fictional showcase is currently sold out. Follow StageFront for future editions.' },
  { id: 'frame-by-frame', title: 'Frame by Frame', subtitle: 'A street photography walk', category: 'Workshops', city: 'Bengaluru', venue: 'Church Street Meeting Point', address: 'Church Street, Bengaluru', date: '2026-11-29', time: '7:00 AM', duration: '3 hours', language: 'English', age: '16+', price: 899, image: image('photo-1452780212940-6f5c0d14d848'), accent: '#88a6a0', status: 'ON_SALE', description: 'Learn to see the city differently through light, composition, and candid moments. Bring a camera or smartphone, comfortable shoes, and curiosity. Fictional learning experience.' },
  { id: 'winter-stories', title: 'Winter Stories Festival', subtitle: 'Small stories. Big feelings.', category: 'Festivals', city: 'Delhi', venue: 'The Garden Amphitheatre', address: 'Lodhi Road, New Delhi', date: '2026-12-19', time: '2:00 PM', duration: '6 hours', language: 'Hindi, English', age: 'All ages', price: 799, image: image('photo-1492684223066-81342ee5ff30'), accent: '#7fa18f', status: 'ON_SALE', description: 'An afternoon of storytelling, acoustic music, spoken word, and winter food under the trees. A fictional community gathering for this demonstration.' },
  {id:'krishna-sessions',title:'Krishna River Sessions',subtitle:'Vijayawada, turn up the evening.',category:'Music',city:'Vijayawada',venue:'Riverfront Demo Stage',address:'Berm Park area, Vijayawada, Andhra Pradesh',latitude:16.5013,longitude:80.6277,date:'2026-12-06',time:'6:00 PM',duration:'3 hours',language:'Telugu, English',age:'16+',price:799,image:image('photo-1470229722913-7c0e2dbbafd3'),accent:'#7f69b1',status:'ON_SALE',description:'A fictional riverside showcase in Vijayawada. The illustrative pin must be verified by an organizer before a real event is published.'},
  {id:'guntur-arts',title:'Guntur Arts Evening',subtitle:'A new story, closer to home.',category:'Theatre',city:'Guntur',venue:'Guntur Demo Arts Hall',address:'Brodipet, Guntur, Andhra Pradesh',latitude:16.3067,longitude:80.4365,date:'2026-12-13',time:'7:00 PM',duration:'2 hours',language:'Telugu',age:'All ages',price:499,image:image('photo-1503095396549-807759245b35'),accent:'#bd8196',status:'ON_SALE',description:'An original fictional arts evening for the Guntur catalogue. The venue pin is illustrative and requires organizer verification before live sales.'}

];

// Clearly fictional catalogue examples. Fixed dates remain historical rather than moving forward silently.
for (const city of ['Vijayawada','Guntur']) {
  for (const [index,category] of ['Music','Comedy','Sports','Theatre','Festivals','Workshops'].entries()) {
    const template=seedEvents.find(event=>event.category===category)!;
    seedEvents.push({...template,id:`regional-${city.toLowerCase()}-${category.toLowerCase()}`,title:`${city} ${category === 'Music' ? 'Riverlight Live' : category === 'Comedy' ? 'Laugh Lounge' : category === 'Sports' ? 'Community Sports Night' : category === 'Theatre' ? 'Stories on Stage' : category === 'Festivals' ? 'Culture Weekend' : 'Creative Studio'}`,city,venue:`${city} Sample ${category === 'Sports' ? 'Arena' : 'Community Hall'}`,address:`${city}, Andhra Pradesh (illustrative venue)`,date:`2026-12-${String(15+index).padStart(2,'0')}`,status:'ON_SALE',price:399+index*200,description:`Fictional ${category.toLowerCase()} experience created for the StageFront demo in ${city}. Practice booking and explore the venue tools. This listing does not represent a real event.`});
  }
  const template=seedEvents.find(event=>event.city===city)!;
  seedEvents.push({...template,id:`finished-${city.toLowerCase()}`,title:`${city} Monsoon Memories`,date:'2026-09-20',status:'ON_SALE',description:'A finished fictional community evening. Browse its event details and venue; ticket sales are closed.'});
}

// A fictional zone-pass example; reserved-seat events keep their existing layout.
Object.assign(seedEvents.find(event => event.id === 'colour-field')!, {
  admissionMode: 'ZONE_PASSES', venueCapacity: 96,
  zones: [
    {id: 'a266cbe7-bccd-4f61-a063-18c8f94f4221', name: 'Gold', price: 1499, capacity: 40, admissionType: 'FIRST_COME_SEATED'},
    {id: 'e6f31c72-888c-4331-a7a1-4972a1084d86', name: 'Silver', price: 999, capacity: 56, admissionType: 'STANDING'},
  ],
});
seedEvents.push({
  ...seedEvents.find(event=>event.id==='krishna-sessions')!,
  id:'riverfront-passes',title:'Vijayawada Riverfront Live — Gold & Silver',
  subtitle:'One evening. Choose your zone.',date:'2026-12-27',price:999,
  admissionMode:'ZONE_PASSES',venueCapacity:96,
  zones:[
    {id:'demo-riverfront-gold',name:'Gold',price:1499,capacity:40,admissionType:'FIRST_COME_SEATED'},
    {id:'demo-riverfront-silver',name:'Silver',price:999,capacity:56,admissionType:'STANDING'},
  ],
  description:'A fictional Vijayawada concert for practicing zone-pass bookings. Gold has first-come seating; Silver is standing. No seat number is assigned. This demo listing does not grant real admission.',
});
// Original fictional screenings. Movie reservations are the only numbered-seat workflow.
seedEvents.push(
 {...seedEvents.find(e=>e.id==='paper-moon')!,id:'movie-paper-moon',title:'Paper Moon — The Film',subtitle:'A fictional cinematic journey',category:'Movies',city:'Vijayawada',venue:'StageFront Demo Cinemas',address:'MG Road, Vijayawada (illustrative cinema)',date:'2026-11-14',time:'6:00 PM',duration:'2 hours',admissionMode:'RESERVED_SEATING',venueCapacity:96,screen:'Screen 1 · 2D',moviePricing:{Classic:180,Prime:250,Recliner:400},description:'An original fictional film screening for the StageFront demo. Choose your exact row and seat in the cinema. This is not a real movie release.'},
 {...seedEvents.find(e=>e.id==='sunset-sessions')!,id:'movie-river-of-stars',title:'River of Stars',subtitle:'Some journeys begin in the dark',category:'Movies',city:'Guntur',venue:'StageFront Demo Multiplex',address:'Brodipet, Guntur (illustrative cinema)',date:'2026-11-21',time:'7:30 PM',duration:'2.5 hours',admissionMode:'RESERVED_SEATING',venueCapacity:96,screen:'Screen 2 · 2D',moviePricing:{Classic:150,Prime:220,Recliner:350},description:'A fictional film about friendship and a journey across the night sky. Select numbered cinema seats and complete a demo booking.'}
);
seedEvents.push(
  {...seedEvents.find(event => event.id === 'afterglow')!, id: 'finished-demo-music', title: 'Summer Soundscape', date: '2026-08-15', description: 'A fictional past outdoor music event.'},
  {...seedEvents.find(event => event.id === 'laugh-lines')!, id: 'finished-demo-comedy', title: 'The Last Laugh', date: '2026-09-12', description: 'A fictional past comedy performance.'},
);
const movieTemplate = seedEvents.find(event => event.id === 'movie-paper-moon')!;
seedEvents.push(
  {...movieTemplate, id:'movie-ocean-dreams', title:'Ocean Dreams', language:'English', movieFormat:'3D', popularity:98, description:'A fictional ocean adventure through a luminous underwater world.'},
  {...movieTemplate, id:'movie-monsoon-letters', title:'Monsoon Letters', language:'Hindi', movieFormat:'2D', popularity:82, description:'A fictional drama about a long-awaited letter and a monsoon journey.'},
  {...movieTemplate, id:'movie-skyward', title:'Skyward', language:'Telugu', movieFormat:'3D', popularity:93, description:'A fictional adventure high above the clouds.'},
  {...movieTemplate, id:'movie-golden-hour', title:'The Golden Hour', language:'Tamil', movieFormat:'2D', popularity:76, description:'A fictional story of friendship and a journey at sunset.'},
);
const previousArtwork = new Map(seedEvents.map(event => [event.id, event.image]));
for(const event of seedEvents){
 event.image = `/events/${event.id}.jpg`;
 if(['afterglow','riverfront-passes'].includes(event.id))event.zones=concertShowcaseZones(event.id);
 Object.assign(event,normalizeExperience(event));
}

export type DemoVenue = {id:string;name:string;city:string;address:string;capacity:number;latitude?:number;longitude?:number};
type State = { admissionRevision?:number; admissionNotice?:string; catalogueRevision?:number; programmeWeekend?:string; places?: DemoVenue[]; eventReviews?:Record<string,Array<EventReview & {userId:string}>>; version: 1; events: EventRecord[]; user: User | null; saved: string[]; holds: Hold[]; bookings: Booking[] };
const KEY = 'stagefront-demo-v1';
export const HOLD_DURATION_MS = 10 * 60 * 1000;
export const MAX_SEATS = 6;
const listeners = new Set<() => void>();
let revision = 0;
let channel: BroadcastChannel | undefined;
let storageWritable = true;
const makeId = (prefix: string) => `${prefix}-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
// Give repeat performances their own inventory and dates, including on older installations.
// Original listings remain available to tickets and the Finished archive.
function addWeekendProgramme(data: State): State {
  const weekend = new Date(Date.now() + 330 * 60_000); // Indian local calendar date
  weekend.setUTCDate(weekend.getUTCDate() + ((6 - weekend.getUTCDay() + 7) % 7 || 7));
  const saturday = weekend.toISOString().slice(0, 10);
  
  weekend.setUTCDate(weekend.getUTCDate() + 1);
  const sunday = weekend.toISOString().slice(0, 10);
  for (const [templateId, date] of [
    ['afterglow', saturday], ['movie-paper-moon', saturday],
    ['laugh-lines', saturday], ['weekend-roast', sunday],
    ['court-side', saturday], ['regional-guntur-sports', sunday],
    ['paper-moon', saturday], ['guntur-arts', sunday],
    ['colour-field', saturday], ['winter-stories', sunday],
    ['midnight-echoes', sunday], ['frame-by-frame', saturday],
    ['clay-club', sunday], ['movie-river-of-stars', sunday],
  ]) {
    const template = seedEvents.find(event => event.id === templateId)!;
    const id = `${templateId}-${date}`;
    if (data.events.some(event => event.id === id)) continue;
    data.events.push({
      ...template, id, date,
      zones: template.zones?.map(zone => ({ ...zone, id: `${id}-${zone.id}` })),
    });
  }
  // A varied Hyderabad programme keeps every category populated for the demo.
  const programme = [
    {category:'Movies', template:'movie-paper-moon', titles:['The Last Horizon','The Lantern Sea','Beyond the Clouds'], images:['programme-movies-1','programme-movies-2','movie-skyward']},
    {category:'Music', template:'afterglow', titles:['Rooftop Rhythms','The Midnight Set','Acoustic Under Stars'], images:['programme-music-1','programme-music-2','midnight-echoes']},
    {category:'Comedy', template:'laugh-lines', titles:['The Punchline Club','Laugh Out Loud','Comedy After Dark'], images:['programme-comedy-1','programme-comedy-2','weekend-roast']},
    {category:'Sports', template:'court-side', titles:['City Basketball Challenge','Badminton Open','The Community Run'], images:['programme-sports-1','programme-sports-2','court-side']},
    {category:'Theatre', template:'paper-moon', titles:['The Open Door','Letters from Home','A Midsummer Story'], images:['programme-theatre-1','programme-theatre-2','paper-moon']},
    {category:'Festivals', template:'colour-field', titles:['Garden Arts Festival','City Lights Festival','The Makers Fair'], images:['programme-festivals-1','programme-festivals-2','winter-stories']},
    {category:'Workshops', template:'clay-club', titles:['Creative Clay Studio','Printmaking Together','Photography Walk'], images:['programme-workshops-1','programme-workshops-2','frame-by-frame']},
  ];
  for (const group of programme) {
    const template=seedEvents.find(event=>event.id===group.template)!;
    group.titles.forEach((title,index)=>{
      const date=new Date(`${saturday}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate()+index);
      const day=date.toISOString().slice(0,10);
      const id=`hyderabad-${group.category.toLowerCase()}-${index+1}-${day}`;
      if(data.events.some(event=>event.id===id))return;
      data.events.push({...template,id,title,subtitle:'A StageFront demo experience',city:'Hyderabad',
        venue:group.category==='Movies'?'StageFront Demo Cinema':'Hyderabad Demo Venue',
        address:'Hyderabad, Telangana (illustrative venue)',latitude:undefined,longitude:undefined,venueId:undefined,
        date:day,time:'7:00 PM',status:'ON_SALE',image:`/events/${group.images[index]}.jpg`,
        zones:template.zones?.map(zone=>({...zone,id:`${id}-${zone.id}`})),
        description:`A fictional ${group.category.toLowerCase()} experience in Hyderabad, created for the StageFront demo.`});
    });
  }
  // Each screening has its own event ID and seat inventory.
  for (const [templateId, date] of [['movie-paper-moon', saturday], ['movie-river-of-stars', sunday], ['movie-ocean-dreams', saturday], ['movie-monsoon-letters', saturday], ['movie-skyward', sunday], ['movie-golden-hour', sunday]]) {
    const template = seedEvents.find(event => event.id === templateId)!;
    for (const show of [
      { key: 'first', label: 'First show', time: '1:00 PM', screen: 'Screen 1 · 48 seats', capacity: 48 },
      { key: 'second', label: 'Second show', time: '5:00 PM', screen: 'Screen 2 · 120 seats', capacity: 120 },
      { key: 'premiere', label: 'Premiere', time: '8:00 PM', screen: 'Screen 3 · 192 seats', capacity: 192 },
    ]) {
      const id = `${templateId}-${date}-${show.key}`;
      if (!data.events.some(event => event.id === id)) {
        data.events.push({ ...template, id, date, time: show.time, screen: `${show.screen} · ${template.movieFormat || '2D'}`, venueCapacity: show.capacity, subtitle: show.label });
      }
    }
  }
  data.programmeWeekend = saturday;
  return data;
}
const fresh = (): State => addWeekendProgramme({ admissionRevision:1, catalogueRevision:6, version: 1, events: seedEvents.map(e => ({ ...e, zones: e.zones?.map(zone => ({...zone})) })), user: null, saved: [], holds: [], bookings: [], eventReviews:{} });
function readState(): State {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    const value = raw ? JSON.parse(raw) : null;
    if (value?.version === 1 && Array.isArray(value.events) && Array.isArray(value.holds) && Array.isArray(value.bookings) && Array.isArray(value.saved)) {
      if(value.catalogueRevision!==6){
        value.events=[...value.events,...seedEvents.filter(seed=>!value.events.some((event:EventRecord)=>event.id===seed.id))];
        value.catalogueRevision=6;
      }
      if(value.admissionRevision!==1){
        const converted=new Set(value.events.filter((event:EventRecord)=>!isMovie(event)&&event.admissionMode!=='ZONE_PASSES').map((event:EventRecord)=>event.id));
        value.events=value.events.map((event:EventRecord)=>normalizeExperience(!event.zones?.length&&["afterglow","riverfront-passes"].includes(event.id)?{...event,zones:concertShowcaseZones(event.id)}:event));
        const previousHolds=value.holds.length;
        value.holds=value.holds.filter((hold:Hold)=>!converted.has(hold.eventId)||hold.admissionMode==='ZONE_PASSES');
        if(previousHolds!==value.holds.length)value.admissionNotice='Live events now use zone passes. Your unfinished numbered-seat hold was released; please choose a zone again. Confirmed bookings have been preserved.';
        value.admissionRevision=1;
      }
      value.eventReviews ||= {};
      value.events=value.events.map((event:EventRecord)=>({...event,image:event.image.replace('photo-1565193298357-c5b55ae69e3c','photo-1493106641515-6b5631de4bb9')}));
      for (const event of value.events as EventRecord[]) {
        const templateId = event.id.replace(/-\d{4}-\d{2}-\d{2}$/, "");
        if (previousArtwork.get(templateId) === event.image) event.image = `/events/${templateId}.jpg`;
      }
      return addWeekendProgramme(value);
    }
  } catch { /* In private/blocked storage this demo remains usable in memory. */ }
  return fresh();
}
let state = readState();
export const events: EventRecord[] = [...state.events];
function emit() { revision++; listeners.forEach(listener => listener()); }
function reload() { state = readState(); events.splice(0, events.length, ...state.events); emit(); }
function persist() {
  events.splice(0, events.length, ...state.events);
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageWritable = true; } catch { storageWritable = false; }
  channel?.postMessage('updated');
  emit();
}
function refreshFromStorage() { if (storageWritable) state = readState(); }
function expireHolds() { state.holds = state.holds.filter(hold => hold.expiresAt > Date.now()); }
async function atomic<T>(action: () => T): Promise<T> {
  const execute = () => { refreshFromStorage(); expireHolds(); return action(); };
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request('stagefront-demo-inventory', execute);
  return execute();
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => { if (event.key === KEY) reload(); });
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('stagefront-demo');
    channel.onmessage = reload;
  }
  window.setInterval(() => {
    if (state.holds.some(hold => hold.expiresAt <= Date.now())) {
      refreshFromStorage(); expireHolds(); persist();
    }
  }, 1000);
}
export const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useStore() { return useSyncExternalStore(subscribe, () => revision, () => 0); }
export const getUser = () => state.user;
export const getSaved = () => [...state.saved];
export const getAllEvents = () => [...state.events];
export const getStorageStatus = () => storageWritable;
export function setDemoUser(name: string, email: string, role: User['role'] = 'CUSTOMER'): User {
  const cleanEmail = email.trim().toLowerCase();
  if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error('Please enter your name and a valid email address.');
  refreshFromStorage();
  const user = { id: `demo-${cleanEmail}`, name: name.trim(), email: cleanEmail, role };
  state.user = user; persist(); return user;
}
export function updateProfile(name: string, email: string): User {
  refreshFromStorage();
  if (!state.user) throw new Error('Open a demo session to update your profile.');
  if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error('Enter a valid name and email.');
  const previousId = state.user.id;
  const cleanEmail = email.trim().toLowerCase();
  const nextId = `demo-${cleanEmail}`;
  // Demo login derives identity from email, so migrate owned records with a profile change.
  state.bookings = state.bookings.map(booking => booking.userId === previousId ? { ...booking, userId: nextId } : booking);
  state.holds = state.holds.map(hold => hold.userId === previousId ? { ...hold, userId: nextId } : hold);
  state.user = { ...state.user, id: nextId, name: name.trim(), email: cleanEmail };
  persist(); return state.user;
}
export function logout() { state.user = null; persist(); }
export function toggleSaved(eventId: string): boolean {
  refreshFromStorage();
  if (!state.events.some(event => event.id === eventId)) throw new Error('This event is no longer available.');
  const isSaved = state.saved.includes(eventId);
  state.saved = isSaved ? state.saved.filter(id => id !== eventId) : [...state.saved, eventId];
  persist(); return !isSaved;
}
const seedSold = new Set(['A4', 'A5', 'A10', 'B9', 'B10', 'C3', 'C4', 'D8', 'E5', 'E6', 'F2', 'G10']);
function makeSeats(eventId: string): Seat[] {
  const event = state.events.find(event => event.id === eventId);
  if (!event || !isMovie(event)) return [];
  const activeHolds = state.holds.filter(hold => hold.eventId === eventId && hold.expiresAt > Date.now());
  const soldSeats = new Set(state.bookings.filter(booking => booking.eventId === eventId && booking.status === 'CONFIRMED').flatMap(booking => booking.seatIds));
  const capacity=Math.min(312,event.venueCapacity || 96);
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0,Math.ceil(capacity/12)).split('').flatMap((row, rowIndex) => Array.from({ length: Math.min(12,capacity-rowIndex*12) }, (_, index): Seat => {
    const id = `${row}${index + 1}`;
    const tier = rowIndex < 2 ? 'Classic' : rowIndex < 6 ? 'Prime' : 'Recliner';
    const hold = activeHolds.find(hold => hold.seatIds.includes(id));
    return {
      id, row, number: index + 1, tier, price: (event.moviePricing || defaultMoviePricing)[tier],
      accessible: rowIndex === Math.ceil(capacity / 12) - 1 && [1, 2].includes(index + 1),
      status: event.status === 'SOLD_OUT' || seedSold.has(id) || soldSeats.has(id) ? 'sold' : hold ? (hold.userId === state.user?.id ? 'mine' : 'held') : 'available',
    };
  }));
}
export const getSeats = (eventId: string) => makeSeats(eventId);
export const getHold = (eventId?: string) => state.holds.find(hold => hold.userId === state.user?.id && hold.expiresAt > Date.now() && (!eventId || hold.eventId === eventId));
export const getHoldById = (id: string) => state.holds.find(hold => hold.id === id && hold.userId === state.user?.id && hold.expiresAt > Date.now());
export function calculatePrice(subtotal: number) {
  const fees = Math.round(subtotal * 0.05);
  const taxes = Math.round(fees * 0.18);
  return { subtotal, fees, taxes, total: subtotal + fees + taxes };
}
export function createHold(eventId: string, seatIds: string[]): Promise<Hold> {
  return atomic(() => {
    if (!state.user) throw new Error('Open a demo session before reserving seats.');
    const event = state.events.find(event => event.id === eventId);
    if (!event || !eventBookable(event)) throw new Error('Tickets are not available for this event.');
    if (!isMovie(event)) throw new Error('Choose pass quantities for this event instead of assigned seats.');
    const unique = [...new Set(seatIds)];
    if (!unique.length || unique.length !== seatIds.length || unique.length > MAX_SEATS) throw new Error(`Choose between 1 and ${MAX_SEATS} different seats.`);
    const seats = makeSeats(eventId);
    const unavailable = unique.filter(id => { const seat = seats.find(seat => seat.id === id); return !seat || !['available', 'mine'].includes(seat.status); });
    if (unavailable.length) throw new Error(`Seat ${unavailable.join(', ')} was just reserved or is unavailable. Please choose another seat.`);
    const existing = getHold(eventId);
    if (existing && existing.seatIds.length === unique.length && unique.every(id => existing.seatIds.includes(id))) return existing;
    const price = calculatePrice(seats.filter(seat => unique.includes(seat.id)).reduce((sum, seat) => sum + seat.price, 0));
    const hold: Hold = { id: makeId('hold'), eventId, seatIds: unique, expiresAt: Date.now() + HOLD_DURATION_MS, userId: state.user.id, admissionMode:'RESERVED_SEATING', subtotal:price.subtotal, fee:price.fees, tax:price.taxes, total:price.total };
    state.holds = state.holds.filter(item => !(item.userId === state.user!.id && item.eventId === eventId));
    state.holds.push(hold); persist(); return hold;
  });
}
export function getZones(eventId: string): ZoneAvailability[] {
  const event = state.events.find(item => item.id === eventId);
  if (!event || event.admissionMode !== 'ZONE_PASSES') return [];
  let legacy=state.bookings.filter(item=>item.eventId===eventId&&item.status==='CONFIRMED'&&!item.zoneItems?.length).reduce((sum,item)=>sum+item.seatIds.length,0);
  const rows = (event.zones || []).map(zone => {
    const legacyInZone=Math.min(legacy,zone.capacity);legacy-=legacyInZone;
    const sold = state.bookings.filter(item => item.eventId === eventId && item.status === 'CONFIRMED').flatMap(item => item.zoneItems || []).filter(item => item.zoneId === zone.id).reduce((sum, item) => sum + item.quantity, 0);
    const held = state.holds.filter(item => item.eventId === eventId && item.expiresAt > Date.now()).flatMap(item => item.zoneItems || []).filter(item => item.zoneId === zone.id).reduce((sum, item) => sum + item.quantity, 0);
    return {...zone, sold:sold+legacyInZone, held, available: eventBookable(event) ? Math.max(0, zone.capacity - sold - legacyInZone - held) : 0};
  });
  return rows.map(row=>{
    if(!row.sharedArea)return row;
    const used=rows.filter(other=>other.sharedArea===row.sharedArea).reduce((sum,other)=>sum+other.sold+other.held,0);
    return {...row,available:eventBookable(event)?Math.max(0,row.capacity-used):0};
  });
}
export function createZoneHold(eventId: string, items: ZoneSelection[]): Promise<Hold> {
  return atomic(() => {
    if (!state.user) throw new Error('Open a demo session before reserving passes.');
    const event = state.events.find(item => item.id === eventId);
    if (!event || event.admissionMode !== 'ZONE_PASSES' || !eventBookable(event)) throw new Error('Passes are not available for this event.');
    validateEventAdmission(event);
    const total = items.reduce((sum, item) => sum + item.quantity, 0);
    if (!items.length || total < 1 || total > MAX_SEATS || items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1) || new Set(items.map(item => item.zoneId)).size !== items.length) throw new Error(`Choose between 1 and ${MAX_SEATS} passes across different zones.`);
    const existing = getHold(eventId);
    const availability = getZones(eventId);
    const zoneItems = items.map(item => {
      const zone = availability.find(zone => zone.id === item.zoneId);
      const owned = existing?.zoneItems?.filter(old => old.zoneId === item.zoneId || (zone?.sharedArea && availability.some(other=>other.id===old.zoneId && other.sharedArea===zone.sharedArea))).reduce((sum,old)=>sum+old.quantity,0) || 0;
      if (!zone || item.quantity > zone.available + owned) throw new Error(`${zone?.name || 'This zone'} no longer has that many passes. Please refresh and choose again.`);
      return {zoneId:zone.id,zoneName:zone.name,admissionType:zone.admissionType,quantity:item.quantity,unitPrice:zone.price,total:zone.price*item.quantity};
    });
    for(const area of new Set(availability.map(zone=>zone.sharedArea).filter(Boolean))){
      const group=availability.filter(zone=>zone.sharedArea===area);
      const ids=new Set(group.map(zone=>zone.id));
      const owned=existing?.zoneItems?.filter(item=>ids.has(item.zoneId)).reduce((sum,item)=>sum+item.quantity,0)??0;
      const requested=zoneItems.filter(item=>ids.has(item.zoneId)).reduce((sum,item)=>sum+item.quantity,0);
      if(requested>group[0].available+owned)throw new Error(`${area} has insufficient remaining capacity.`);
    }
    if (existing?.zoneItems?.length === zoneItems.length && zoneItems.every(item => existing.zoneItems?.some(previous => previous.zoneId === item.zoneId && previous.quantity === item.quantity))) return existing;
    const price = calculatePrice(zoneItems.reduce((sum,item)=>sum+item.total,0));
    const hold: Hold = {id:makeId('hold'),eventId,seatIds:[],userId:state.user.id,expiresAt:Date.now()+HOLD_DURATION_MS,admissionMode:'ZONE_PASSES',zoneItems,subtotal:price.subtotal,fee:price.fees,tax:price.taxes,total:price.total};
    state.holds = state.holds.filter(item => !(item.userId === state.user!.id && item.eventId === eventId));
    state.holds.push(hold);persist();return hold;
  });
}
export function releaseHold(id: string) {
  refreshFromStorage();
  state.holds = state.holds.filter(hold => hold.id !== id || hold.userId !== state.user?.id); persist();
}
export const getBookings = () => state.bookings.filter(booking => booking.userId === state.user?.id).sort((a, b) => b.createdAt - a.createdAt);
export function getEventReviews(eventId:string):EventReviews {
  refreshFromStorage();
  const rows=state.eventReviews?.[eventId]||[];
  const user=state.user;
  const visible=rows.filter(review=>state.bookings.some(booking=>booking.userId===review.userId&&booking.eventId===eventId&&booking.status==='CONFIRMED'));
  const reviews=visible.map(({rating,comment,updatedAt})=>({rating,comment,updatedAt}));
  const myReview=user?reviews.find((_,index)=>visible[index].userId===user.id):undefined;
  return {averageRating:reviews.length?reviews.reduce((sum,review)=>sum+review.rating,0)/reviews.length:0,reviewCount:reviews.length,eligible:!!user&&state.bookings.some(booking=>booking.userId===user.id&&booking.eventId===eventId&&booking.status==='CONFIRMED'),myReview,reviews};
}
export function saveEventReview(eventId:string,rating:number,comment:string):EventReviews {
  refreshFromStorage();
  if(!Number.isInteger(rating)||rating<1||rating>5)throw new Error('Choose a rating from 1 to 5.');
  const text=comment.trim();
  if(!text||text.length>2000)throw new Error('Write feedback between 1 and 2,000 characters.');
  const user=state.user;
  if(!user||!state.bookings.some(booking=>booking.userId===user.id&&booking.eventId===eventId&&booking.status==='CONFIRMED'))throw new Error('A confirmed ticket is required to review this event.');
  const rows=state.eventReviews??(state.eventReviews={});
  const previous=rows[eventId]||[];
  const review={userId:user.id,rating,comment:text,updatedAt:new Date().toISOString()};
  rows[eventId]=[...previous.filter(item=>item.userId!==user.id),review];
  persist();
  return getEventReviews(eventId);
}
export const getAllBookings = () => state.user?.role === 'ADMIN' || state.user?.role === 'EVENT_MANAGER' ? [...state.bookings].sort((a, b) => b.createdAt - a.createdAt) : [];
export const getBooking = (id: string) => getBookings().find(booking => booking.id === id);
export function confirmHold(id: string, contact?: { name?: string; email?: string; method?: PaymentMethod }): Promise<Booking> {
  return atomic(() => {
    if (!state.user) throw new Error('Your demo session has ended. Please open a new session.');
    const previous = state.bookings.find(booking => booking.holdId === id && booking.userId === state.user?.id);
    if (previous) return previous;
    const hold = state.holds.find(hold => hold.id === id && hold.userId === state.user!.id);
    if (!hold || hold.expiresAt <= Date.now()) throw new Error('Your hold has expired. Please select your seats again.');
    const event = state.events.find(event => event.id === hold.eventId);
    if (!event || !eventBookable(event)) throw new Error('This event is no longer accepting bookings.');
    const seats = makeSeats(hold.eventId).filter(seat => hold.seatIds.includes(seat.id));
    if (hold.admissionMode !== 'ZONE_PASSES' && (seats.length !== hold.seatIds.length || seats.some(seat => seat.status !== 'mine'))) throw new Error('Your seats could not be confirmed. Please refresh the seat map.');
    if (hold.admissionMode === 'ZONE_PASSES' && !hold.zoneItems?.length) throw new Error('Your pass hold is invalid. Please select your passes again.');
    const price = calculatePrice(hold.admissionMode === 'ZONE_PASSES' ? hold.zoneItems!.reduce((sum,item)=>sum+item.total,0) : seats.reduce((sum, seat) => sum + seat.price, 0));
    const booking: Booking = {
      id: `SF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      holdId: id, eventId: hold.eventId, seatIds: [...hold.seatIds], createdAt: Date.now(), total: price.total,
      refundPolicyVersion:1, paymentStatus:'DEMO_SUCCESS', paymentMethod:contact?.method || 'upi', status: 'CONFIRMED', userId: state.user.id, ticketCode: makeId('sft'),
      contactName: contact?.name?.trim() || state.user.name, contactEmail: contact?.email?.trim() || state.user.email,
      admissionMode: hold.admissionMode || 'RESERVED_SEATING', zoneItems: hold.zoneItems?.map(item => ({...item})), subtotal:price.subtotal,fee:price.fees,tax:price.taxes,
    };
    state.bookings.push(booking); state.holds = state.holds.filter(item => item.id !== id); persist(); return booking;
  });
}
export const refundTerms = 'Ticket price refunded: 100% at least 48 hours before the start, 75% at least 24 hours before, 50% at least 4 hours before, and 0% after that. Fees and taxes are excluded.';
export function demoRefund(booking: Booking, event: EventRecord, now = Date.now()) {
  const hours = (eventStart(event) - now) / 3600000;
  const percent = hours >= 48 ? 100 : hours >= 24 ? 75 : hours >= 4 ? 50 : 0;
  const base = booking.subtotal ?? Math.max(0, booking.total - (booking.fee ?? 0) - (booking.tax ?? 0));
  return {percent, amount: Math.round(base * percent) / 100};
}
export function canCancelBooking(booking: Booking): boolean {
  const event = state.events.find(item => item.id === booking.eventId);
  return booking.status === 'CONFIRMED' && !!event && eventStart(event) > Date.now();
}
export function cancelBooking(id: string) {
  refreshFromStorage();
  const booking = state.bookings.find(booking => booking.id === id && booking.userId === state.user?.id);
  if (!booking) throw new Error('Booking not found.');
  if (booking.status === 'CANCELLED') return booking;
  if (!canCancelBooking(booking)) throw new Error('The performance has already started.');
  const event = state.events.find(item => item.id === booking.eventId)!;
  booking.refundAmount = demoRefund(booking, event).amount;
  booking.refundStatus = booking.refundAmount ? 'DEMO_REFUNDED' : 'NO_REFUND';
  booking.status = 'CANCELLED'; persist(); return booking;
}
export const getCities = () => [...new Set([...DEFAULT_CITIES, ...getVenues().map(place=>place.city.trim()), ...state.events.map(event => event.city.trim())])].sort((a,b)=>a.localeCompare(b));
export function saveEvent(record: EventRecord) {
  validateVenue(record);
  refreshFromStorage();
  if (!['EVENT_MANAGER', 'ADMIN'].includes(state.user?.role || '')) throw new Error('Open a management demo session to manage events.');
  if (!record.title.trim() || !record.venue.trim() || !record.city.trim() || !record.date || !Number.isFinite(record.price) || record.price < 0) throw new Error('Enter the required event details and a valid price.');
  const index = state.events.findIndex(event => event.id === record.id);
  const existing = index >= 0 ? state.events[index] : undefined;
  if (existing && existing.status !== 'DRAFT' && ((existing.admissionMode || 'RESERVED_SEATING') !== (record.admissionMode || 'RESERVED_SEATING') || JSON.stringify(existing.zones || []) !== JSON.stringify(record.zones || []) || existing.category!==record.category || JSON.stringify(existing.moviePricing)!==JSON.stringify(record.moviePricing) || (existing.venueCapacity || 96) !== (record.venueCapacity || 96))) throw new Error('Published admission modes, zones and capacities cannot be changed.');
  validateEventAdmission(record);
  record={...record,createdAt:existing?.createdAt ?? Number(record.id.match(/^event-(\d+)$/)?.[1] || Date.now()),price:isMovie(record)?Math.min(...Object.values(record.moviePricing || defaultMoviePricing)):Math.min(...record.zones!.map(zone=>zone.price))};
  if(record.admissionMode!=='ZONE_PASSES'&&record.venueCapacity&&(!Number.isInteger(record.venueCapacity)||record.venueCapacity<1||record.venueCapacity>312))throw new Error('Numbered demo layouts support 1-312 seats. Use zone passes for larger venues.');
  if(record.status==='ON_SALE'&&!eventBookable(record))throw new Error('Choose a future event date and time before publishing.');
  if (index >= 0) state.events[index] = { ...record };
  else state.events.push({ ...record });
  persist(); return record;
}
export function deleteEvent(eventId: string) {
  refreshFromStorage();
  if (!['EVENT_MANAGER', 'ADMIN'].includes(state.user?.role || '')) throw new Error('Open a management demo session to manage events.');
  if (state.bookings.some(booking => booking.eventId === eventId && booking.status === 'CONFIRMED')) throw new Error('This event has confirmed bookings. Cancel the event instead of deleting it.');
  if (state.holds.some(hold => hold.eventId === eventId && hold.expiresAt > Date.now())) throw new Error('This event has active seat holds. Wait for them to expire before deleting it.');
  state.events = state.events.filter(event => event.id !== eventId);
  state.saved = state.saved.filter(id => id !== eventId);
  persist();
}
export function resetDemo() { state = fresh(); persist(); }

export function getVenues(): DemoVenue[] {
  return Array.from(new Map([
    ...state.events.map(event => ({id:event.venueId || event.id,name:event.venue,city:event.city,address:event.address,capacity:event.venueCapacity || 96,latitude:event.latitude,longitude:event.longitude})),
    ...(state.places || [])
  ].map(place=>[`${place.city.toLowerCase()}|${place.name.toLowerCase()}`,place])).values());
}
export function saveVenue(input: Omit<DemoVenue,'id'>): DemoVenue {
  refreshFromStorage();
  if (!['ADMIN','EVENT_MANAGER'].includes(state.user?.role || '')) throw new Error('Open a management demo session to add places.');
  const place={...input,name:input.name.trim(),city:input.city.trim(),address:input.address.trim(),id:makeId('venue')};
  validateVenue({...place,venue:place.name});
  if (!Number.isInteger(place.capacity) || place.capacity<1 || place.capacity>50000) throw new Error('Capacity must be between 1 and 50,000.');
  if (getVenues().some(v=>v.city.toLowerCase()===place.city.toLowerCase() && v.name.toLowerCase()===place.name.toLowerCase())) throw new Error('This place already exists in this city.');
  state.places=[...(state.places || []),place];persist();return place;
}
export async function confirmDemoPayment(id: string, contact: {name: string; email: string}, method: PaymentMethod, details: DemoPaymentDetails | string) {
  validateDemoPayment(method, details);
  return confirmHold(id, {name: contact.name, email: contact.email, method});
}

export const getAdmissionNotice=()=>state.admissionNotice || '';
export function dismissAdmissionNotice(){state.admissionNotice='';persist()}
