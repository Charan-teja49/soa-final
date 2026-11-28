import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cancelBooking,confirmHold,createHold,createZoneHold,events,getHold,getSeats,getZones,HOLD_DURATION_MS,resetDemo,saveEvent,setDemoUser,type EventRecord} from './demo-store';
import {formatAdmissionSummary,getBookingQuantity,validateZones} from './admission';

const gold='a266cbe7-bccd-4f61-a063-18c8f94f4221',silver='e6f31c72-888c-4331-a7a1-4972a1084d86';
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-28T10:00:00Z'));resetDemo();setDemoUser('Arjun','arjun@example.test')});
afterEach(()=>vi.useRealTimers());
describe('zone-pass demo inventory and reservation snapshots',()=>{
 it('holds mixed tiers with authoritative totals and no assigned seats',async()=>{
  const hold=await createZoneHold('colour-field',[{zoneId:gold,quantity:2},{zoneId:silver,quantity:1}]);
  expect(hold.seatIds).toEqual([]);expect(getSeats('colour-field')).toEqual([]);expect(hold.admissionMode).toBe('ZONE_PASSES');
  expect(hold.subtotal).toBe(3997);expect(hold.total).toBe(4233);expect(getBookingQuantity(hold)).toBe(3);
  expect(formatAdmissionSummary(hold)).toBe('Gold × 2 · Silver × 1');
  expect(hold.zoneItems?.[0].admissionType).toBe('FIRST_COME_SEATED');expect(hold.zoneItems?.[1].admissionType).toBe('STANDING');
  await expect(createHold('colour-field',['A1'])).rejects.toThrow(/pass quantities/);
 });
 it('confirms idempotently, accounts for sold passes and restores capacity on cancellation',async()=>{
  const hold=await createZoneHold('colour-field',[{zoneId:gold,quantity:2}]);
  expect(getZones('colour-field').find(zone=>zone.id===gold)?.held).toBe(2);
  const booking=await confirmHold(hold.id);expect((await confirmHold(hold.id)).id).toBe(booking.id);
  expect(booking.seatIds).toEqual([]);expect(booking.zoneItems?.[0].quantity).toBe(2);
  expect(getZones('colour-field').find(zone=>zone.id===gold)).toMatchObject({held:0,sold:2,available:38});
  cancelBooking(booking.id);expect(getZones('colour-field').find(zone=>zone.id===gold)).toMatchObject({held:0,sold:0,available:40});
 });
 it('rejects the whole mixed-zone request when one zone has insufficient capacity',async()=>{
  const seed=events.find(event=>event.id==='colour-field')!;
  setDemoUser('Manager','manager@example.test','EVENT_MANAGER');
  saveEvent({...seed,id:'tiny-zones',venueCapacity:3,zones:[{id:gold,name:'Gold',price:1499,capacity:2,admissionType:'FIRST_COME_SEATED'},{id:silver,name:'Silver',price:999,capacity:1,admissionType:'STANDING'}]});
  setDemoUser('Arjun','arjun@example.test');await createZoneHold('tiny-zones',[{zoneId:gold,quantity:2}]);
  setDemoUser('Maya','maya@example.test');
  await expect(createZoneHold('tiny-zones',[{zoneId:gold,quantity:1},{zoneId:silver,quantity:1}])).rejects.toThrow(/no longer/);
  expect(getHold('tiny-zones')).toBeUndefined();expect(getZones('tiny-zones').find(zone=>zone.id===silver)?.available).toBe(1);
 });
 it('expires passes and rejects invalid, duplicate and more-than-six quantities',async()=>{
  await expect(createZoneHold('colour-field',[{zoneId:gold,quantity:4},{zoneId:silver,quantity:3}])).rejects.toThrow(/6/);
  await expect(createZoneHold('colour-field',[{zoneId:gold,quantity:1.5}])).rejects.toThrow();
  await expect(createZoneHold('colour-field',[{zoneId:gold,quantity:1},{zoneId:gold,quantity:1}])).rejects.toThrow();
  const hold=await createZoneHold('colour-field',[{zoneId:gold,quantity:2}]);vi.setSystemTime(Date.now()+HOLD_DURATION_MS+1);
  await expect(confirmHold(hold.id)).rejects.toThrow(/expired/);expect(getZones('colour-field').find(zone=>zone.id===gold)?.available).toBe(40);
 });
 it('validates venue limits and protects published zones while allowing draft configuration',()=>{
  const event=events.find(event=>event.id==='colour-field')!;expect(()=>validateZones(event.zones,50)).toThrow(/exceeds/);
  expect(()=>validateZones([{...event.zones![0],name:'X'.repeat(61)}],96)).toThrow(/1–60/);
  setDemoUser('Manager','manager@example.test','EVENT_MANAGER');
  expect(()=>saveEvent({...event,zones:event.zones!.map(zone=>({...zone,price:zone.price+1}))})).toThrow(/Published/);
  const draft:EventRecord={...event,id:'draft-passes',status:'DRAFT'};saveEvent(draft);
  expect(()=>saveEvent({...draft,venueCapacity:120,zones:[{...event.zones![0],name:'Custom circle',capacity:120}]})).not.toThrow();
 });
});
it('shares physical space across separately priced passes',async()=>{
  setDemoUser('Admin','admin@example.test','ADMIN');
  const source=events.find(item=>item.id==='colour-field')!;
  const zones=source.zones!.slice(0,2).map(zone=>({...zone,capacity:3,sharedArea:'Floor',admissionType:'STANDING' as const}));
  saveEvent({...source,id:'shared-floor',venueCapacity:3,zones});
  await expect(createZoneHold('shared-floor',zones.map(zone=>({zoneId:zone.id,quantity:2})))).rejects.toThrow(/capacity/);
  await createZoneHold('shared-floor',[{zoneId:zones[0].id,quantity:2}]);
  expect(getZones('shared-floor').map(zone=>zone.available)).toEqual([1,1]);
});
