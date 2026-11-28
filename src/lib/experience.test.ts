import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import * as store from './demo-store';
import {isMovie} from './experience';
import {validateEventAdmission} from './admission';

beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-31T10:00:00Z'));store.resetDemo();store.setDemoUser('Guest','guest@example.test')});
afterEach(()=>vi.useRealTimers());
describe('movie and live-event admission',()=>{
 it('offers numbered seats only for movies throughout the catalogue',()=>{
  for(const event of store.events){expect(event.admissionMode).toBe(isMovie(event)?'RESERVED_SEATING':'ZONE_PASSES');if(!isMovie(event))expect(store.getSeats(event.id)).toEqual([])}
  expect(store.getSeats('movie-paper-moon').find(seat=>seat.id==='A1')?.price).toBe(180);
  expect(store.getSeats('movie-paper-moon').find(seat=>seat.id==='C1')?.price).toBe(250);
  expect(store.getSeats('movie-paper-moon').find(seat=>seat.id==='G1')?.price).toBe(400);
 });
 it('rejects the wrong reservation mechanism for either experience',async()=>{
  await expect(store.createHold('afterglow',['A1'])).rejects.toThrow();
  await expect(store.createZoneHold('movie-paper-moon',[{zoneId:'gold',quantity:1}])).rejects.toThrow();
 });
 it('snapshots different category prices and entry rules in a mixed booking',async()=>{
  const zones=store.getZones('afterglow');expect(zones.map(zone=>zone.price)).toEqual([5000,3500,2500,1500]);
  const hold=await store.createZoneHold('afterglow',[{zoneId:zones[1].id,quantity:2},{zoneId:zones[3].id,quantity:1}]);
  expect(hold.subtotal).toBe(8500);expect(hold.seatIds).toEqual([]);
  const booking=await store.confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','guest@upi');
  expect(booking.zoneItems?.map(item=>item.admissionType)).toEqual(['FIRST_COME_SEATED','STANDING']);
  expect(store.getZones('afterglow')[1].sold).toBe(2);
 });
 it('validates experience modes and all cinema price bands',()=>{
  const movie=store.events.find(isMovie)!;const live=store.events.find(event=>!isMovie(event))!;
  expect(()=>validateEventAdmission({...movie,admissionMode:'ZONE_PASSES'})).toThrow('numbered');
  expect(()=>validateEventAdmission({...live,admissionMode:'RESERVED_SEATING'})).toThrow('zone passes');
  expect(()=>validateEventAdmission({...movie,moviePricing:{Classic:180,Prime:250,Recliner:0}})).toThrow('cinema ticket prices');
 });
 it('preserves legacy confirmed tickets and counts them against capacity while releasing unfinished seat holds',async()=>{
  const hold=await store.createHold('movie-paper-moon',['A1']);
  const booking=await store.confirmDemoPayment(hold.id,{name:'Guest',email:'guest@example.test'},'upi','guest@upi');
  const pending=await store.createHold('movie-paper-moon',['A2']);
  const old=JSON.parse(localStorage.getItem('stagefront-demo-v1')!);
  delete old.admissionRevision;
  old.events=old.events.map((event:any)=>event.id==='afterglow'?{...event,admissionMode:'RESERVED_SEATING',zones:undefined}:event);
  old.bookings=old.bookings.map((item:any)=>item.id===booking.id?{...item,eventId:'afterglow'}:item);
  old.holds=old.holds.map((item:any)=>item.id===pending.id?{...item,eventId:'afterglow'}:item);
  localStorage.setItem('stagefront-demo-v1',JSON.stringify(old));vi.resetModules();
  const upgraded=await import('./demo-store');
  expect(upgraded.getBookings().find(item=>item.id===booking.id)?.seatIds).toEqual(['A1']);
  expect(upgraded.getHoldById(pending.id)).toBeUndefined();
  expect(upgraded.getAdmissionNotice()).toContain('preserved');
  expect(upgraded.getZones('afterglow').reduce((sum,zone)=>sum+zone.sold,0)).toBe(1);
  expect(upgraded.getSeats('afterglow')).toEqual([]);
 });
});
