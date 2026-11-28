import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {resetDemo,setDemoUser,createHold,confirmDemoPayment,getBookings,getSeats,getHoldById,saveVenue,getVenues,getCities,saveEvent,events,createZoneHold,getZones,cancelBooking} from './demo-store';
import {blankDemoPaymentDetails, generateDemoPaymentDetails, validateDemoPayment, validDemoUpi} from './demo-payment';
import {eventBookable,eventFinished} from './event-lifecycle';

beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-30T10:00:00Z'));resetDemo();setDemoUser('Demo Guest','guest@example.test')});
afterEach(()=>vi.useRealTimers());
describe('demo payment lifecycle',()=>{
 it.each(['guest@upi','guest.name@oksbi','ana-r_2@newhandle','9876543210@ybl','9876543210@upi','9123456789@okaxis','9876543210','+91 71234-56789'])('accepts sample format %s',value=>expect(validDemoUpi(value)).toBe(true));
 it.each(['','guest','guest@','@upi','guest name@upi','guest@upi<script>','987654321','12345678901','91abc1234567890'])('rejects malformed format %s',value=>expect(validDemoUpi(value)).toBe(false));
 it('rejects an invalid UPI ID without consuming the hold',async()=>{const hold=await createHold('movie-paper-moon',['A1']);await expect(confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','bad')).rejects.toThrow('valid UPI');expect(getHoldById(hold.id)).toBeDefined();expect(getBookings()).toHaveLength(0)});
 it('confirms once, persists the method, excludes the UPI ID and releases inventory on cancellation',async()=>{const hold=await createHold('movie-paper-moon',['A1']);const booking=await confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','private.sample@upi');const repeat=await confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','private.sample@upi');expect(repeat.id).toBe(booking.id);expect(getBookings()).toHaveLength(1);expect(booking.paymentStatus).toBe('DEMO_SUCCESS');expect(booking.paymentMethod).toBe('upi');expect(localStorage.getItem('stagefront-demo-v1')).not.toContain('private.sample@upi');expect(getSeats('movie-paper-moon').find(s=>s.id==='A1')?.status).toBe('sold');cancelBooking(booking.id);expect(getSeats('movie-paper-moon').find(s=>s.id==='A1')?.status).toBe('available')});
 it('accepts a manually entered card and keeps its details out of storage', async () => {
   const zone = getZones('colour-field')[0];
   const hold = await createZoneHold('colour-field', [{zoneId: zone.id, quantity: 2}]);
   const card = {...blankDemoPaymentDetails(), cardholder: 'A Test Holder', cardNumber: '1234-5678-9012-3456', expiry: '10/2026', cvv: '9876'};
   const contact = {name: 'Guest', email: 'guest@example.test'};
   for (const invalid of [{cardNumber: '1234'}, {expiry: '09/26'}, {expiry: '15/28'}, {cvv: '1a2'}, {cardholder: ' '}]) {
     await expect(confirmDemoPayment(hold.id, contact, 'card', {...card, ...invalid})).rejects.toThrow();
     expect(getBookings()).toHaveLength(0);
     expect(getHoldById(hold.id)).toBeDefined();
   }
   const booking = await confirmDemoPayment(hold.id, contact, 'card', card);
   expect(booking.zoneItems?.[0].quantity).toBe(2);
   expect(booking.paymentMethod).toBe('card');
   expect(getZones('colour-field')[0].sold).toBe(2);
   const saved = localStorage.getItem('stagefront-demo-v1')!;
   expect(saved).not.toContain(card.cardholder);
   expect(saved).not.toContain(card.cardNumber);
   expect(saved).not.toContain(card.expiry);
   expect(saved).not.toContain('"cvv"');
 });
 it('keeps the hold after malformed wallet details and accepts a corrected mobile', async () => {
   const contact = {name: 'Guest', email: 'guest@example.test'};
   const hold = await createHold('movie-paper-moon', ['A1']);
   const details = blankDemoPaymentDetails();
   await expect(confirmDemoPayment(hold.id, contact, 'razorpay', {...details, walletMobile: '123'})).rejects.toThrow('10-digit wallet');
   expect(getHoldById(hold.id)).toBeDefined();
   const walletMobile = '+91 81234 54678';
   const booking = await confirmDemoPayment(hold.id, contact, 'razorpay', {...details, walletMobile});
   expect(booking.paymentMethod).toBe('razorpay');
   expect(booking.paymentStatus).toBe('DEMO_SUCCESS');
   expect(localStorage.getItem('stagefront-demo-v1')).not.toContain(walletMobile);
 });
 it.each(['upi','card','razorpay'] as const)('completes checkout using generated %s details', async method => {
   const hold = await createHold('movie-paper-moon', ['A1']);
   const booking = await confirmDemoPayment(hold.id, {name:'Guest', email:'guest@example.test'}, method, generateDemoPaymentDetails(method));
   expect(booking.paymentStatus).toBe('DEMO_SUCCESS');
   expect(booking.paymentMethod).toBe(method);
 });
 it('checks only the currently selected instrument', () => {
   const details = {...blankDemoPaymentDetails(), upi: 'random.name@psp', cardNumber: '12'};
   expect(() => validateDemoPayment('upi', details)).not.toThrow();
   expect(() => validateDemoPayment('card', details)).toThrow();
 });
 it('does not confirm an expired hold',async()=>{const hold=await createHold('movie-paper-moon',['A1']);vi.advanceTimersByTime(601000);await expect(confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','guest@upi')).rejects.toThrow('expired')});
});
describe('places and event discovery',()=>{
 it('keeps show inventories independent across differently sized screens', async () => {
   const shows = events.filter(event => event.title === 'Paper Moon — The Film' && ['First show', 'Second show', 'Premiere'].includes(event.subtitle || ''));
   expect(shows).toHaveLength(3);
   expect(shows.map(show => getSeats(show.id).length)).toEqual([48, 120, 192]);
   const hold = await createHold(shows[0].id, ['A1']);
   await confirmDemoPayment(hold.id, {name:'Guest', email:'guest@example.test'}, 'upi', 'guest@upi');
   expect(getSeats(shows[0].id).find(seat => seat.id === 'A1')?.status).toBe('sold');
   expect(getSeats(shows[1].id).find(seat => seat.id === 'A1')?.status).toBe('available');
 });
 it('offers four additional movies with separate screenings and formats', () => {
   for (const title of ['Ocean Dreams', 'Monsoon Letters', 'Skyward', 'The Golden Hour']) {
     const shows = events.filter(event => event.title === title && eventBookable(event) && ['First show','Second show','Premiere'].includes(event.subtitle || ''));
     expect(shows).toHaveLength(3);
     expect(new Set(shows.map(show => show.id)).size).toBe(3);
     expect(shows[0].movieFormat).toMatch(/^[23]D$/);
   }
 });
 it('allows a creator to add any city and use the saved venue',()=>{setDemoUser('Manager','manager@example.test','EVENT_MANAGER');const venue=saveVenue({name:'Canal Studio',city:'Tenali',address:'Sample Road, Tenali',capacity:96,latitude:16.24,longitude:80.64});expect(getCities()).toContain('Tenali');expect(getVenues().find(v=>v.id===venue.id)?.capacity).toBe(96);saveEvent({...events[0],id:'tenali-test',title:'Tenali Sample Evening',city:venue.city,venue:venue.name,venueId:venue.id,address:venue.address,status:'ON_SALE'});expect(events.find(e=>e.id==='tenali-test')?.venueId).toBe(venue.id)});
 it('rejects unauthorized places, invalid pins, invalid capacity and duplicates',()=>{expect(()=>saveVenue({name:'Hall',city:'Tenali',address:'Sample',capacity:96})).toThrow('management');setDemoUser('Admin','admin@example.test','ADMIN');expect(()=>saveVenue({name:'Hall',city:'Tenali',address:'Sample',capacity:0})).toThrow('Capacity');expect(()=>saveVenue({name:'Hall',city:'Tenali',address:'Sample',capacity:96,latitude:100,longitude:80})).toThrow('latitude');saveVenue({name:'Hall',city:'Tenali',address:'Sample',capacity:96});expect(()=>saveVenue({name:'hall',city:'tenali',address:'Sample',capacity:96})).toThrow('already exists')});
 it('includes every sample category in both requested cities',()=>{for(const city of ['Vijayawada','Guntur'])for(const category of ['Music','Comedy','Sports','Theatre','Festivals','Workshops'])expect(events.some(e=>e.city===city&&e.category===category&&eventBookable(e))).toBe(true)});
 it('keeps finished details discoverable but rejects reservations',async()=>{const past=events.find(e=>e.id==='finished-guntur')!;expect(eventFinished(past)).toBe(true);expect(eventBookable(past)).toBe(false);await expect(createHold(past.id,['A1'])).rejects.toThrow('not available')});
 it('closes booking at the start and labels finished after the duration',()=>{const event={...events[0],date:'2026-10-30',time:'7:00 PM',duration:'90 minutes'};expect(eventBookable(event,Date.parse('2026-10-30T13:30:00Z'))).toBe(false);expect(eventFinished(event,Date.parse('2026-10-30T14:00:00Z'))).toBe(false);expect(eventFinished(event,Date.parse('2026-10-30T15:00:00Z'))).toBe(true)});
 it('honors small numbered venue capacities and rejects oversized numbered layouts',()=>{setDemoUser('Manager','manager@example.test','EVENT_MANAGER');const event={...events.find(e=>e.id==='movie-paper-moon')!,id:'small-venue',venueCapacity:18};saveEvent(event);expect(getSeats(event.id)).toHaveLength(18);expect(()=>saveEvent({...event,id:'too-large',venueCapacity:500})).toThrow('zone passes')});
 it('adds the upgraded catalogue without losing older bookings or custom events',async()=>{const hold=await createHold('movie-paper-moon',['A1']);const booking=await confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','guest@upi');const old=JSON.parse(localStorage.getItem('stagefront-demo-v1')!);delete old.catalogueRevision;old.events=[old.events.find((event:any)=>event.id==='movie-paper-moon'),{...events[0],id:'existing-custom',title:'Existing custom event'}];localStorage.setItem('stagefront-demo-v1',JSON.stringify(old));vi.resetModules();const upgraded=await import('./demo-store');expect(upgraded.events.some(event=>event.id==='riverfront-passes')).toBe(true);expect(upgraded.events.some(event=>event.id==='existing-custom')).toBe(true);expect(upgraded.getBookings().find(item=>item.id===booking.id)).toBeDefined()});
});

it('offers two distinct bookable titles in every category after the original season', () => {
  vi.setSystemTime(new Date('2028-11-28T10:00:00Z'));
  resetDemo();
  for (const category of ['Movies','Music','Comedy','Sports','Theatre','Festivals','Workshops']) {
    const upcoming = events.filter(event => event.category === category && eventBookable(event));
    expect(new Set(upcoming.map(event => event.title)).size, category).toBeGreaterThanOrEqual(2);
  }
});
