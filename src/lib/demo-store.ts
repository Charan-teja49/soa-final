import { DEFAULT_CITIES, validateVenue } from './locations';
import { useSyncExternalStore } from 'react';
import {validateEventAdmission} from './admission';

/** Browser-only demonstration. Never use this adapter as a production authority. */
export const DEMO_MODE = true;
export type AdmissionMode = 'RESERVED_SEATING' | 'ZONE_PASSES';
export type AdmissionType = 'FIRST_COME_SEATED' | 'STANDING';
export type ZoneDefinition = { id: string; name: string; price: number; capacity: number; admissionType: AdmissionType };
export type ZoneAvailability = ZoneDefinition & { available: number; held: number; sold: number };
export type ZoneSelection = { zoneId: string; quantity: number };
export type ZoneBookingItem = { zoneId: string; zoneName: string; admissionType: AdmissionType; quantity: number; unitPrice: number; total: number };
export type EventRecord = {
  id: string; title: string; subtitle?: string; category: string; city: string;
  venue: string; address: string; latitude?: number; longitude?: number; venueId?: string; date: string; time: string; duration: string;
  language: string; age: string; price: number; image: string; accent: string;
  status: 'ON_SALE' | 'SOLD_OUT' | 'CANCELLED' | 'DRAFT'; description: string;
  admissionMode?: AdmissionMode; zones?: ZoneDefinition[]; venueCapacity?: number;
};
export type User = { id: string; name: string; email: string; role: 'CUSTOMER' | 'EVENT_MANAGER' | 'ADMIN' };
export type Seat = {
  id: string; row: string; number: number; tier: 'VIP' | 'Premium' | 'Standard'; price: number;
  status: 'available' | 'sold' | 'held' | 'mine'; accessible: boolean;
};
export type Hold = { id: string; eventId: string; seatIds: string[]; expiresAt: number; userId: string; admissionMode?: AdmissionMode; zoneItems?: ZoneBookingItem[]; subtotal?: number; fee?: number; tax?: number; total?: number };
export type Booking = {
  id: string; eventId: string; seatIds: string[]; createdAt: number; total: number;
  status: 'CONFIRMED' | 'CANCELLED'; userId: string; ticketCode: string;
  paymentStatus?: string; refundStatus?: string; holdId?: string; contactName?: string; contactEmail?: string;
  admissionMode?: AdmissionMode; zoneItems?: ZoneBookingItem[]; subtotal?: number; fee?: number; tax?: number;
};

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

// A fictional zone-pass example; reserved-seat events keep their existing layout.
Object.assign(seedEvents.find(event => event.id === 'colour-field')!, {
  admissionMode: 'ZONE_PASSES', venueCapacity: 96,
  zones: [
    {id: 'a266cbe7-bccd-4f61-a063-18c8f94f4221', name: 'Gold', price: 1499, capacity: 40, admissionType: 'FIRST_COME_SEATED'},
    {id: 'e6f31c72-888c-4331-a7a1-4972a1084d86', name: 'Silver', price: 999, capacity: 56, admissionType: 'STANDING'},
  ],
});
type State = { version: 1; events: EventRecord[]; user: User | null; saved: string[]; holds: Hold[]; bookings: Booking[] };
const KEY = 'stagefront-demo-v1';
export const HOLD_DURATION_MS = 10 * 60 * 1000;
export const MAX_SEATS = 6;
const listeners = new Set<() => void>();
let revision = 0;
let channel: BroadcastChannel | undefined;
let storageWritable = true;
const makeId = (prefix: string) => `${prefix}-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const fresh = (): State => ({ version: 1, events: seedEvents.map(e => ({ ...e, zones: e.zones?.map(zone => ({...zone})) })), user: null, saved: [], holds: [], bookings: [] });
function readState(): State {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    const value = raw ? JSON.parse(raw) : null;
    if (value?.version === 1 && Array.isArray(value.events) && Array.isArray(value.holds) && Array.isArray(value.bookings) && Array.isArray(value.saved)) { value.events = value.events.map((event: EventRecord) => ({ ...event, image: event.image.replace('photo-1565193298357-c5b55ae69e3c', 'photo-1493106641515-6b5631de4bb9') })); return value; }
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
  if (!event || event.admissionMode === 'ZONE_PASSES') return [];
  const activeHolds = state.holds.filter(hold => hold.eventId === eventId && hold.expiresAt > Date.now());
  const soldSeats = new Set(state.bookings.filter(booking => booking.eventId === eventId && booking.status === 'CONFIRMED').flatMap(booking => booking.seatIds));
  return 'ABCDEFGH'.split('').flatMap((row, rowIndex) => Array.from({ length: 12 }, (_, index): Seat => {
    const id = `${row}${index + 1}`;
    const tier = rowIndex < 2 ? 'VIP' : rowIndex < 5 ? 'Premium' : 'Standard';
    const hold = activeHolds.find(hold => hold.seatIds.includes(id));
    return {
      id, row, number: index + 1, tier, price: Math.round(event.price * (tier === 'VIP' ? 1.8 : tier === 'Premium' ? 1.35 : 1)),
      accessible: row === 'H' && [1, 2, 11, 12].includes(index + 1),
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
    if (!event || event.status !== 'ON_SALE') throw new Error('Tickets are not available for this event.');
    if (event.admissionMode === 'ZONE_PASSES') throw new Error('Choose pass quantities for this event instead of assigned seats.');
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
  return (event.zones || []).map(zone => {
    const sold = state.bookings.filter(item => item.eventId === eventId && item.status === 'CONFIRMED').flatMap(item => item.zoneItems || []).filter(item => item.zoneId === zone.id).reduce((sum, item) => sum + item.quantity, 0);
    const held = state.holds.filter(item => item.eventId === eventId && item.expiresAt > Date.now()).flatMap(item => item.zoneItems || []).filter(item => item.zoneId === zone.id).reduce((sum, item) => sum + item.quantity, 0);
    return {...zone, sold, held, available: event.status === 'ON_SALE' ? Math.max(0, zone.capacity - sold - held) : 0};
  });
}
export function createZoneHold(eventId: string, items: ZoneSelection[]): Promise<Hold> {
  return atomic(() => {
    if (!state.user) throw new Error('Open a demo session before reserving passes.');
    const event = state.events.find(item => item.id === eventId);
    if (!event || event.admissionMode !== 'ZONE_PASSES' || event.status !== 'ON_SALE') throw new Error('Passes are not available for this event.');
    validateEventAdmission(event);
    const total = items.reduce((sum, item) => sum + item.quantity, 0);
    if (!items.length || total < 1 || total > MAX_SEATS || items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1) || new Set(items.map(item => item.zoneId)).size !== items.length) throw new Error(`Choose between 1 and ${MAX_SEATS} passes across different zones.`);
    const existing = getHold(eventId);
    const availability = getZones(eventId);
    const zoneItems = items.map(item => {
      const zone = availability.find(zone => zone.id === item.zoneId);
      const owned = existing?.zoneItems?.find(zone => zone.zoneId === item.zoneId)?.quantity || 0;
      if (!zone || item.quantity > zone.available + owned) throw new Error(`${zone?.name || 'This zone'} no longer has that many passes. Please refresh and choose again.`);
      return {zoneId:zone.id,zoneName:zone.name,admissionType:zone.admissionType,quantity:item.quantity,unitPrice:zone.price,total:zone.price*item.quantity};
    });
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
export const getAllBookings = () => state.user?.role === 'ADMIN' || state.user?.role === 'EVENT_MANAGER' ? [...state.bookings].sort((a, b) => b.createdAt - a.createdAt) : [];
export const getBooking = (id: string) => getBookings().find(booking => booking.id === id);
export function confirmHold(id: string, contact?: { name?: string; email?: string }): Promise<Booking> {
  return atomic(() => {
    if (!state.user) throw new Error('Your demo session has ended. Please open a new session.');
    const previous = state.bookings.find(booking => booking.holdId === id && booking.userId === state.user?.id);
    if (previous) return previous;
    const hold = state.holds.find(hold => hold.id === id && hold.userId === state.user!.id);
    if (!hold || hold.expiresAt <= Date.now()) throw new Error('Your hold has expired. Please select your seats again.');
    const event = state.events.find(event => event.id === hold.eventId);
    if (!event || event.status !== 'ON_SALE') throw new Error('This event is no longer accepting bookings.');
    const seats = makeSeats(hold.eventId).filter(seat => hold.seatIds.includes(seat.id));
    if (hold.admissionMode !== 'ZONE_PASSES' && (seats.length !== hold.seatIds.length || seats.some(seat => seat.status !== 'mine'))) throw new Error('Your seats could not be confirmed. Please refresh the seat map.');
    if (hold.admissionMode === 'ZONE_PASSES' && !hold.zoneItems?.length) throw new Error('Your pass hold is invalid. Please select your passes again.');
    const price = calculatePrice(hold.admissionMode === 'ZONE_PASSES' ? hold.zoneItems!.reduce((sum,item)=>sum+item.total,0) : seats.reduce((sum, seat) => sum + seat.price, 0));
    const booking: Booking = {
      id: `SF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      holdId: id, eventId: hold.eventId, seatIds: [...hold.seatIds], createdAt: Date.now(), total: price.total,
      status: 'CONFIRMED', userId: state.user.id, ticketCode: makeId('sft'),
      contactName: contact?.name?.trim() || state.user.name, contactEmail: contact?.email?.trim() || state.user.email,
      admissionMode: hold.admissionMode || 'RESERVED_SEATING', zoneItems: hold.zoneItems?.map(item => ({...item})), subtotal:price.subtotal,fee:price.fees,tax:price.taxes,
    };
    state.bookings.push(booking); state.holds = state.holds.filter(item => item.id !== id); persist(); return booking;
  });
}
export function canCancelBooking(booking: Booking): boolean {
  const event = state.events.find(event => event.id === booking.eventId);
  if (booking.status !== 'CONFIRMED' || !event) return false;
  const match = event.time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  let eventTime = '00:00';
  if (match) {
    const hour = Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
    eventTime = `${String(hour).padStart(2, '0')}:${match[2]}`;
  }
  return new Date(`${event.date.slice(0, 10)}T${eventTime}:00+05:30`).getTime() - Date.now() > 24 * 60 * 60 * 1000;
}
export function cancelBooking(id: string) {
  refreshFromStorage();
  const booking = state.bookings.find(booking => booking.id === id && booking.userId === state.user?.id);
  if (!booking) throw new Error('Booking not found.');
  if (booking.status === 'CANCELLED') return booking;
  if (!canCancelBooking(booking)) throw new Error('Cancellation is available until 24 hours before the event starts.');
  booking.status = 'CANCELLED'; persist(); return booking;
}
export const getCities = () => [...new Set([...DEFAULT_CITIES, ...state.events.map(event => event.city.trim())])].sort((a,b)=>a.localeCompare(b));
export function saveEvent(record: EventRecord) {
  validateVenue(record);
  refreshFromStorage();
  if (!['EVENT_MANAGER', 'ADMIN'].includes(state.user?.role || '')) throw new Error('Open a management demo session to manage events.');
  if (!record.title.trim() || !record.venue.trim() || !record.city.trim() || !record.date || !Number.isFinite(record.price) || record.price < 0) throw new Error('Enter the required event details and a valid price.');
  const index = state.events.findIndex(event => event.id === record.id);
  const existing = index >= 0 ? state.events[index] : undefined;
  if (existing && existing.status !== 'DRAFT' && ((existing.admissionMode || 'RESERVED_SEATING') !== (record.admissionMode || 'RESERVED_SEATING') || JSON.stringify(existing.zones || []) !== JSON.stringify(record.zones || []) || (existing.venueCapacity || 96) !== (record.venueCapacity || 96))) throw new Error('Published admission modes, zones and capacities cannot be changed.');
  validateEventAdmission(record);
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
