import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import VenueLocation from './VenueLocation';
import type {EventRecord} from '../lib/store';
let root:Root,host:HTMLDivElement,success:(p:any)=>void,failure:(e:any)=>void;
const watch=vi.fn(),clear=vi.fn();
const event={venue:'Test Hall',city:'Guntur',address:'Test Road',latitude:16.3067,longitude:80.4365} as EventRecord;
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;host=document.createElement('div');document.body.append(host);root=createRoot(host);watch.mockImplementation((a,b)=>{success=a;failure=b;return 7});Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:watch,clearWatch:clear}});Object.defineProperty(window,'isSecureContext',{configurable:true,value:true})});
afterEach(async()=>{await act(()=>root.unmount());host.remove();vi.clearAllMocks()});
describe('foreground venue tracking',()=>{
 it('does not request location automatically',async()=>{await act(()=>root.render(<VenueLocation event={event}/>));expect(watch).not.toHaveBeenCalled();expect(host.textContent).toContain('Use my location')});
 it('updates distance after explicit opt-in and stops on request',async()=>{await act(()=>root.render(<VenueLocation event={event}/>));await act(()=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.includes('Use my location'))!.click());await act(()=>success({coords:{latitude:16.3,longitude:80.4,accuracy:12},timestamp:Date.now()}));expect(host.textContent).toContain('Straight-line distance');expect(host.textContent).toContain('±12 m');await act(()=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.includes('Stop tracking'))!.click());expect(clear).toHaveBeenCalledWith(7)});
 it('explains denied permission and retains directions',async()=>{await act(()=>root.render(<VenueLocation event={event}/>));await act(()=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.includes('Use my location'))!.click());await act(()=>failure({code:1}));expect(host.querySelector('[role=alert]')?.textContent).toContain('permission was denied');expect(host.querySelectorAll('a').length).toBe(2)});
});
