import {describe,it,expect,vi,afterEach} from 'vitest';
import {DEMO_MODE,setDemoUser,normalizeEvent,normalizeBooking,eventInstant,initialize,getConnection,events} from './store';
afterEach(()=>vi.unstubAllGlobals());
describe('live adapter safety and server data',()=>{
 it('defaults to live services and refuses browser role escalation',()=>{expect(DEMO_MODE).toBe(false);expect(()=>setDemoUser('Fake Admin','fake@example.test','ADMIN')).toThrow('disabled')});
 it('keeps venue pins and India event time from the server',()=>{const event=normalizeEvent({id:'e',title:'Live Event',city:'Guntur',venue:'Hall',venue_id:'v',address:'Road',latitude:16.3,longitude:80.4,start_time:'2026-12-13T13:30:00Z',end_time:'2026-12-13T15:30:00Z',price:499,status:'ON_SALE',category:'Music',image:'https://example.test/image',description:'Event'});expect(event.date).toBe('2026-12-13');expect(event.time).toBe('7:00 PM');expect(event.latitude).toBe(16.3);expect(eventInstant(event).toISOString()).toBe('2026-12-13T13:30:00.000Z')});
 it('preserves cancellation and refund status rather than inventing a successful payment',()=>{const booking=normalizeBooking({id:'b',event_id:'e',user_id:'u',status:'CANCELLED',created_at:'2026-10-27T10:00:00Z',total:1059,seats:[{seat_id:'A1'}],payment_status:'REFUND_PENDING',refund_status:'REFUND_PENDING',tickets:[]});expect(booking.status).toBe('CANCELLED');expect(booking.refundStatus).toBe('REFUND_PENDING');expect(booking.seatIds).toEqual(['A1'])});
 it('shows a connection failure instead of switching to local demo data',async()=>{vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new TypeError('offline')));await initialize();expect(getConnection().error).toContain('Cannot reach the API Gateway');expect(events).toHaveLength(0)});
});
