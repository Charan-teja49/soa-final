import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {DEMO_MODE,events,getAvailabilityStatus,getZones,loadZones,normalizeBooking,normalizeEvent,normalizeHold} from './store';
import {formatAdmissionSummary} from './admission';
const rawEvent={id:'zone-live-test',title:'Fictional zone concert',category:'Music',city:'Vijayawada',venue:'Hall',address:'Test Road',start_time:'2026-12-12T13:30:00Z',end_time:'2026-12-12T16:30:00Z',price:999,image:'https://example.test/image.jpg',description:'A fictional sample',status:'ON_SALE',admission_mode:'ZONE_PASSES',venue_capacity:96,zones:[{id:'gold',name:'Gold',price:1499,capacity:40,admission_type:'FIRST_COME_SEATED'},{id:'silver',name:'Silver',price:999,capacity:56,admission_type:'STANDING'}]};
beforeEach(()=>events.splice(0,events.length,normalizeEvent(rawEvent)));
afterEach(()=>{vi.unstubAllGlobals();events.splice(0,events.length)});
describe('live zone adapter fail-closed behavior',()=>{
 it('preserves zone terms and authoritative booking amounts while hiding inventory tokens',()=>{
  expect(DEMO_MODE).toBe(false);const event=normalizeEvent(rawEvent);expect(event.zones?.[0]).toMatchObject({name:'Gold',admissionType:'FIRST_COME_SEATED',capacity:40});
  const raw={id:'hold',event_id:rawEvent.id,user_id:'u',expires_at:new Date(Date.now()+600000).toISOString(),created_at:new Date().toISOString(),status:'CONFIRMED',admission_mode:'ZONE_PASSES',subtotal:2998,fee:150,tax:27,total:3175,seats:[{seat_id:'INTERNAL-TOKEN-NEVER-DISPLAY'}],zone_items:[{zone_id:'gold',zone_name:'Gold',admission_type:'FIRST_COME_SEATED',quantity:2,unit_price:1499,total:2998}]};
  const hold=normalizeHold(raw),booking=normalizeBooking(raw);expect(hold).toMatchObject({subtotal:2998,fee:150,tax:27,total:3175,seatIds:[]});expect(booking.seatIds).toEqual([]);expect(formatAdmissionSummary(booking)).toBe('Gold × 2');
 });
 it('uses verified live counts and clears cached availability after a malformed response',async()=>{
  const zones=rawEvent.zones.map(zone=>({...zone,available:zone.capacity,held:0,sold:0}));
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({zones,revision:2,serverTime:new Date().toISOString()}),{status:200})));
  await loadZones(rawEvent.id);expect(getZones(rawEvent.id)[0].available).toBe(40);expect(getAvailabilityStatus(rawEvent.id).state).toBe('Live');
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({zones:[],revision:3}),{status:200})));
  await expect(loadZones(rawEvent.id)).rejects.toThrow(/verified/);expect(getZones(rawEvent.id)).toEqual([]);expect(getAvailabilityStatus(rawEvent.id).updatedAt).toBe(0);
 });
});
