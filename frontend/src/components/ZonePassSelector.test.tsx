import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import type {EventRecord} from '../lib/demo-store';
const mocks=vi.hoisted(()=>({active:undefined as any,verified:true,create:vi.fn(),release:vi.fn(),onHeld:vi.fn()}));
vi.mock('../lib/store',()=>({
 DEMO_MODE:false,MAX_SEATS:6,useStore:()=>0,watchZones:()=>()=>{},loadZones:async()=>{},getUser:()=>({id:'u'}),
 getHold:()=>mocks.active,getAvailabilityStatus:()=>({state:mocks.verified?'Live':'Availability unverified',updatedAt:mocks.verified?Date.now():0}),
 getZones:()=>[{id:'gold',available:40},{id:'silver',available:56}],
 admissionDescription:(type:string)=>type==='STANDING'?'Standing · no assigned seat':'Seated · first come, first served',
 calculatePrice:(subtotal:number)=>({subtotal,total:subtotal}),createZoneHold:mocks.create,releaseHold:mocks.release,
}));
import ZonePassSelector from './ZonePassSelector';
const event={id:'sample',title:'Fictional showcase',status:'ON_SALE',admissionMode:'ZONE_PASSES',zones:[{id:'gold',name:'Gold',price:1499,capacity:40,admissionType:'FIRST_COME_SEATED'},{id:'silver',name:'Silver',price:999,capacity:56,admissionType:'STANDING'}]} as EventRecord;
let root:Root,host:HTMLDivElement;
const button=(label:string)=>host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;mocks.active=undefined;mocks.verified=true;mocks.create.mockReset();mocks.release.mockReset().mockImplementation(async()=>{mocks.active=undefined});mocks.onHeld.mockReset();host=document.createElement('div');document.body.append(host);root=createRoot(host)});
afterEach(async()=>{await act(()=>root.unmount());host.remove()});
describe('zone pass customer controls',()=>{
 it('locks quantities for an active hold and requires explicit release before changes',async()=>{
  mocks.active={id:'existing',eventId:'sample',admissionMode:'ZONE_PASSES',seatIds:[],zoneItems:[{zoneId:'gold',zoneName:'Gold',quantity:2,unitPrice:1499,total:2998}],expiresAt:Date.now()+600000,total:3175};
  await act(()=>root.render(<ZonePassSelector event={event} onHeld={mocks.onHeld}/>));
  expect(button('Add one Gold pass').disabled).toBe(true);expect(button('Remove one Gold pass').disabled).toBe(true);
  await act(()=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.includes('Continue to checkout'))!.click());
  expect(mocks.onHeld).toHaveBeenCalledWith(mocks.active);expect(mocks.create).not.toHaveBeenCalled();
  await act(async()=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.includes('Release hold & change passes'))!.click());
  expect(mocks.release).toHaveBeenCalledWith('existing');expect(button('Add one Gold pass').disabled).toBe(false);expect(host.querySelector('output')?.textContent).toBe('0');
 });
 it('pauses purchasing when live availability cannot be verified',async()=>{
  mocks.verified=false;await act(()=>root.render(<ZonePassSelector event={event} onHeld={mocks.onHeld}/>));
  expect(button('Add one Gold pass').disabled).toBe(true);expect(host.textContent).toContain('Booking stays paused');
  expect(Array.from(host.querySelectorAll('button')).find(b=>b.textContent==='Continue')?.disabled).toBe(true);
 });
 it('limits the combined quantity across all zones to six',async()=>{
  await act(()=>root.render(<ZonePassSelector event={event} onHeld={mocks.onHeld}/>));
  for(let i=0;i<6;i++)await act(()=>button('Add one Gold pass').click());
  expect(button('Add one Silver pass').disabled).toBe(true);expect(host.textContent).toContain('6 passes selected');
  await act(()=>button('Remove one Gold pass').click());expect(button('Add one Silver pass').disabled).toBe(false);
 });
});
