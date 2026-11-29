import {useSyncExternalStore} from 'react';
import * as demo from './demo-store';
import {apiRequest,restoreSession,setAccessToken,API_BASE_URL} from './transport';
import {DEFAULT_CITIES,validateVenue} from './locations';
import {getBookingQuantity,validateZones} from './admission';
export type {EventRecord,User,Seat,Hold,Booking,AdmissionMode,AdmissionType,ZoneDefinition,ZoneAvailability,ZoneSelection,ZoneBookingItem} from './demo-store';
export type {EventReview,EventReviews} from './demo-store';
import type {EventRecord,User,Seat,Hold,Booking,ZoneDefinition,ZoneAvailability,ZoneSelection,ZoneBookingItem} from './demo-store';
export {formatAdmissionSummary,getBookingQuantity,admissionDescription} from './admission';
export const DEMO_MODE=import.meta.env.VITE_DATA_MODE==='demo';
export const HOLD_DURATION_MS=demo.HOLD_DURATION_MS,MAX_SEATS=demo.MAX_SEATS;
type Raw=Record<string,any>;
let revision=0,initialized=false,initializing:Promise<void>|undefined;
let user:User|null=null,saved:string[]=[],bookings:Booking[]=[],holds:Hold[]=[],allBookings:Booking[]=[],venues:Raw[]=[];
let error='',syncError='',loading=!DEMO_MODE,serverOffset=0;const seatRevisions=new Map<string,number>();
const listeners=new Set<()=>void>(),seatCache=new Map<string,Seat[]>(),connections=new Map<string,{state:string;updatedAt:number}>();
const zoneCache=new Map<string,ZoneAvailability[]>();
export const events:EventRecord[]=DEMO_MODE?demo.events:[];
const emit=()=>{revision++;listeners.forEach(fn=>fn())};
export const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}};
export function useStore(){demo.useStore();return useSyncExternalStore(subscribe,()=>revision,()=>0)}
export const getConnection=()=>({loading,error,syncError,initialized});
export const getUser=()=>DEMO_MODE?demo.getUser():user;
export const getSaved=()=>DEMO_MODE?demo.getSaved():[...saved];
export const getCities=()=>DEMO_MODE?demo.getCities():[...new Set([...DEFAULT_CITIES,...venues.map(v=>v.city),...events.map(e=>e.city)])].sort();
export const getSeats=(id:string)=>DEMO_MODE?demo.getSeats(id):seatCache.get(id)||[];
export function getHoldSubtotal(hold:Hold){if(Number.isFinite(hold.subtotal))return hold.subtotal!;if(hold.zoneItems?.length)return hold.zoneItems.reduce((sum,item)=>sum+item.total,0);return getSeats(hold.eventId).filter(seat=>hold.seatIds.includes(seat.id)).reduce((sum,seat)=>sum+seat.price,0)}
export const getZones=(id:string)=>DEMO_MODE?demo.getZones(id):zoneCache.get(id)||[];
export const getHold=(eventId?:string)=>DEMO_MODE?demo.getHold(eventId):holds.find(h=>(!eventId||h.eventId===eventId)&&h.expiresAt>Date.now());
export const getHoldById=(id:string)=>DEMO_MODE?demo.getHoldById(id):holds.find(h=>h.id===id&&h.expiresAt>Date.now());
export const getBookings=()=>DEMO_MODE?demo.getBookings():[...bookings];
export const getAllBookings=()=>DEMO_MODE?demo.getAllBookings():[...allBookings];
export const getVenues=()=>DEMO_MODE?demo.getVenues():[...venues];
export async function saveVenue(input:Omit<demo.DemoVenue,'id'>){if(DEMO_MODE)return demo.saveVenue(input);const result=await apiRequest('/venues',{method:'POST',body:JSON.stringify(input)});await refreshCatalogue();return result}
export async function confirmDemoPayment(...args:Parameters<typeof demo.confirmDemoPayment>){if(!DEMO_MODE)throw new Error('Simulated payment is only available in demo mode.');return demo.confirmDemoPayment(...args)}
export async function sendDemoBookingConfirmation(booking:Booking,event:EventRecord){if(!DEMO_MODE)throw new Error('Demo booking emails are only available in demo mode.');const recipientEmail=booking.contactEmail?.trim();if(!recipientEmail)throw new Error('Add an email address to receive the confirmation.');await apiRequest('/demo/booking-confirmations',{method:'POST',body:JSON.stringify({recipientEmail,recipientName:booking.contactName||'Guest',eventTitle:event.title,eventDateTime:`${event.date} ${event.time}`,bookingReference:booking.id,ticketCount:getBookingQuantity(booking),demoTotal:booking.total})})}
export async function getEventReviews(eventId:string):Promise<demo.EventReviews>{if(DEMO_MODE)return demo.getEventReviews(eventId);return apiRequest(`/events/${encodeURIComponent(eventId)}/reviews`)}
export async function saveEventReview(eventId:string,rating:number,comment:string):Promise<demo.EventReviews>{if(DEMO_MODE)return demo.saveEventReview(eventId,rating,comment);await apiRequest(`/events/${encodeURIComponent(eventId)}/reviews`,{method:'PUT',body:JSON.stringify({rating,comment})});return getEventReviews(eventId)}
export const getAvailabilityStatus=(id:string)=>connections.get(id)||{state:DEMO_MODE?'Demo updates':'Connecting',updatedAt:0};
export const calculatePrice=demo.calculatePrice;
export function canCancelBooking(booking:Booking){const e=events.find(e=>e.id===booking.eventId);if(DEMO_MODE)return demo.canCancelBooking(booking);return booking.status==='CONFIRMED'&&!!e&&eventInstant(e).getTime()-Date.now()>86400000}
export function eventInstant(e:EventRecord){const m=e.time.match(/(\d+):(\d+)\s*(AM|PM)/i);return new Date(`${e.date.slice(0,10)}T${m?String(Number(m[1])%12+(m[3].toUpperCase()==='PM'?12:0)).padStart(2,'0')+':'+m[2]:'19:00'}:00+05:30`)}
const normalizeZone=(r:Raw):ZoneDefinition=>({id:r.id,name:r.name,price:Number(r.price),capacity:Number(r.capacity),admissionType:r.admission_type||r.admissionType});
const normalizeZoneItems=(items:Raw[]|undefined):ZoneBookingItem[]|undefined=>items?.map(item=>({zoneId:item.zone_id||item.zoneId,zoneName:item.zone_name||item.zoneName,admissionType:item.admission_type||item.admissionType,quantity:Number(item.quantity),unitPrice:Number(item.unit_price??item.unitPrice),total:Number(item.total)}));
export function normalizeEvent(r:Raw):EventRecord{const show=({ 'demo-cinema-first': ['First show', 'Screen 1 · 48 seats'], 'demo-cinema-second': ['Second show', 'Screen 2 · 120 seats'], 'demo-cinema-premiere': ['Premiere', 'Screen 3 · 192 seats'] } as Record<string,string[]>)[r.id];return {id:r.id,title:r.title,createdAt:r.created_at ? Date.parse(r.created_at) : undefined,subtitle:r.show_label||show?.[0],screen:show?.[1]||(r.venue_id?.startsWith('demo-screen-') ? 'Screen '+r.venue_id.slice(-1)+' ? '+r.venue_capacity+' seats ? '+(r.movie_format||'2D') : undefined),movieFormat:r.movie_format||undefined,popularity:r.popularity||undefined,category:r.category,city:r.city,venue:r.venue||'',address:r.address||'',venueId:r.venue_id,latitude:r.latitude===null?undefined:r.latitude,longitude:r.longitude===null?undefined:r.longitude,date:new Date(r.start_time).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),time:new Date(r.start_time).toLocaleTimeString('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'}),duration:`${Math.max(1,(Date.parse(r.end_time)-Date.parse(r.start_time))/60000)} minutes`,language:r.language||'English, Telugu',age:r.age||'All ages',price:r.price,image:r.image,accent:'#7651d0',status:r.status,description:r.description,admissionMode:r.admission_mode||'RESERVED_SEATING',zones:(r.zones||[]).map(normalizeZone),venueCapacity:r.venue_capacity}}
function syncTime(r:Raw){if(r.serverTime)serverOffset=Date.parse(r.serverTime)-Date.now()}
export function normalizeHold(r:Raw):Hold{syncTime(r);return {id:r.id,eventId:r.event_id,userId:r.user_id,seatIds:r.admission_mode==='ZONE_PASSES'?[]:(r.seats||[]).map((s:Raw)=>s.seat_id),expiresAt:Date.parse(r.expires_at)-serverOffset,admissionMode:r.admission_mode||'RESERVED_SEATING',zoneItems:normalizeZoneItems(r.zone_items),subtotal:r.subtotal,fee:r.fee,tax:r.tax,total:r.total}}
export function normalizeBooking(r:Raw):Booking{return {id:r.id,eventId:r.event_id,userId:r.user_id,seatIds:r.admission_mode==='ZONE_PASSES'?[]:(r.seats||[]).map((s:Raw)=>s.seat_id),createdAt:Date.parse(r.created_at),total:r.total,status:r.status==='CANCELLED'?'CANCELLED':'CONFIRMED',ticketCode:r.tickets?.[0]?.id||r.id,paymentStatus:r.payment_status,refundStatus:r.refund_status,admissionMode:r.admission_mode||'RESERVED_SEATING',zoneItems:normalizeZoneItems(r.zone_items),subtotal:r.subtotal,fee:r.fee,tax:r.tax}}
async function readHistory(){const raw=await apiRequest<Raw[]>('/bookings');bookings=raw.filter(b=>['CONFIRMED','CANCELLED'].includes(b.status)).map(normalizeBooking);holds=raw.filter(b=>b.status==='HELD').map(normalizeHold).filter(h=>h.expiresAt>Date.now());emit()}
export async function refreshCatalogue(){if(DEMO_MODE)return;const [catalogue,places]=await Promise.all([apiRequest<Raw[]>('/events'),apiRequest<Raw[]>('/venues')]);venues=places;let merged=catalogue;if(user&&user.role!=='CUSTOMER'){const managed=await apiRequest<Raw[]>('/admin/events');merged=[...new Map([...catalogue,...managed].map(e=>[e.id,e])).values()]}events.splice(0,events.length,...merged.map(r=>({...normalizeEvent(r),venueCapacity:places.find(v=>v.id===r.venue_id)?.capacity??r.venue_capacity})));emit()}
async function accountData(){if(!user)return;saved=await apiRequest<string[]>('/users/me/saved');await readHistory();if(user.role==='ADMIN'){allBookings=(await apiRequest<Raw[]>('/admin/bookings')).filter(b=>['CONFIRMED','CANCELLED'].includes(b.status)).map(normalizeBooking)}emit()}
export async function initialize(){if(DEMO_MODE){initialized=true;loading=false;return}if(initializing)return initializing;initializing=(async()=>{loading=true;error='';emit();try{user=await restoreSession();await refreshCatalogue();if(user)await accountData();initialized=true}catch(e){error=(e as Error).message}finally{loading=false;emit();initializing=undefined}})();return initializing}
window.addEventListener('stagefront-session-expired',()=>{user=null;saved=[];bookings=[];holds=[];allBookings=[];emit()});
export async function authenticate(name:string,email:string,password:string,register=false){const session=await apiRequest<Raw>(register?'/auth/register':'/auth/login',{method:'POST',body:JSON.stringify(register?{name,email,password}:{email,password})});setAccessToken(session.accessToken);user=session.user;await refreshCatalogue();await accountData();emit()}
export function setDemoUser(name:string,email:string,role:User['role']='CUSTOMER'){if(!DEMO_MODE)throw new Error('Demo role switching is disabled in live mode');return demo.setDemoUser(name,email,role)}
export async function becomeAdmin(){
 const current=getUser();
 if(!current)throw new Error('Sign in to become an administrator');
 if(DEMO_MODE){demo.setDemoUser(current.name,current.email,'ADMIN');return}
 const session=await apiRequest<Raw>('/users/me/become-admin',{method:'POST'});
 setAccessToken(session.accessToken);user=session.user;emit();
 await refreshCatalogue();await accountData();
}
export async function logout(){if(DEMO_MODE){demo.logout();return}await apiRequest('/auth/logout',{method:'POST'});setAccessToken();user=null;saved=[];bookings=[];holds=[];allBookings=[];await refreshCatalogue();emit()}
export async function updateProfile(name:string,email:string){if(DEMO_MODE)return demo.updateProfile(name,email);user=await apiRequest<User>('/users/me',{method:'PATCH',body:JSON.stringify({name})});emit();return user}
export async function toggleSaved(id:string){if(DEMO_MODE)return demo.toggleSaved(id);if(!user)throw new Error('Sign in to save events');const exists=saved.includes(id);await apiRequest(`/users/me/saved/${encodeURIComponent(id)}`,{method:exists?'DELETE':'PUT'});saved=exists?saved.filter(x=>x!==id):[...saved,id];emit();return !exists}
export async function loadSeats(id:string){if(DEMO_MODE)return;if(events.find(e=>e.id===id)?.admissionMode==='ZONE_PASSES')return loadZones(id);const [definitions,availability]=await Promise.all([apiRequest<Raw[]>(`/events/${encodeURIComponent(id)}/seats`),apiRequest<Raw>(`/events/${encodeURIComponent(id)}/availability`)]);if((seatRevisions.get(id)||0)>availability.revision)return;seatRevisions.set(id,availability.revision);const byId=new Map(availability.seats.map((r:Raw)=>[r.seat_id,r]));seatCache.set(id,definitions.map(s=>{const r=byId.get(s.seat_id) as Raw|undefined;return {id:s.seat_id,row:s.row_label,number:s.number,tier:s.section==='VIP'?'VIP':s.section==='PREMIUM'?'Premium':'Standard',price:r?.price||0,accessible:s.seat_type==='ACCESSIBLE',status:r?.state==='SOLD'?'sold':r?.state==='HELD'?(r.my_hold_id?'mine':'held'):r?.state==='AVAILABLE'?'available':'held'}}));connections.set(id,{state:'Live',updatedAt:Date.now()});emit()}
export async function loadZones(id:string){if(DEMO_MODE)return;try{const availability=await apiRequest<Raw>(`/events/${encodeURIComponent(id)}/availability`);if((seatRevisions.get(id)||0)>availability.revision)return;const definitions=events.find(e=>e.id===id)?.zones||[];if(!Array.isArray(availability.zones)||!definitions.length||definitions.some(zone=>!availability.zones.some((r:Raw)=>r.id===zone.id)))throw new Error('Pass availability could not be verified.');const zones:ZoneAvailability[]=availability.zones.map((r:Raw)=>({...normalizeZone(r),available:Number(r.available),held:Number(r.held),sold:Number(r.sold)}));if(zones.some(zone=>!Number.isInteger(zone.available)||zone.available<0||zone.available>zone.capacity||!Number.isFinite(zone.price)||zone.price<1))throw new Error('Pass availability could not be verified.');syncTime(availability);seatRevisions.set(id,availability.revision);zoneCache.set(id,zones);connections.set(id,{state:'Live',updatedAt:Date.now()});emit()}catch(error){zoneCache.delete(id);connections.set(id,{state:'Availability unverified · retrying',updatedAt:0});emit();throw error}}
export function watchSeats(id:string){if(DEMO_MODE)return()=>{};let disposed=false,busy=false;const reload=async()=>{if(disposed||busy)return;busy=true;try{await loadSeats(id)}catch{if(!disposed){connections.set(id,{state:'Reconnecting · availability unverified',updatedAt:connections.get(id)?.updatedAt||0});emit()}}finally{busy=false}};void reload();const timer=setInterval(reload,5000);let stream:EventSource|undefined;try{stream=new EventSource(`${API_BASE_URL}/events/${encodeURIComponent(id)}/stream`);stream.addEventListener('availability',reload);stream.onerror=()=>{if(!disposed){connections.set(id,{state:'Polling fallback',updatedAt:connections.get(id)?.updatedAt||0});emit()}}}catch{}return()=>{disposed=true;clearInterval(timer);stream?.close()}}
export const watchZones=watchSeats;
export async function createHold(eventId:string,seatIds:string[]){if(DEMO_MODE)return demo.createHold(eventId,seatIds);const raw=await apiRequest<Raw>('/bookings/holds',{method:'POST',body:JSON.stringify({eventId,seatIds})});const hold=normalizeHold(raw);holds=[...holds.filter(h=>h.id!==hold.id),hold];await loadSeats(eventId);emit();return hold}
export async function createZoneHold(eventId:string,zoneItems:ZoneSelection[]){if(DEMO_MODE)return demo.createZoneHold(eventId,zoneItems);const quantity=zoneItems.reduce((sum,item)=>sum+item.quantity,0);if(!zoneItems.length||quantity<1||quantity>MAX_SEATS||zoneItems.some(item=>!Number.isInteger(item.quantity)||item.quantity<1)||new Set(zoneItems.map(item=>item.zoneId)).size!==zoneItems.length)throw new Error(`Choose between 1 and ${MAX_SEATS} passes across different zones.`);const raw=await apiRequest<Raw>('/bookings/holds',{method:'POST',body:JSON.stringify({eventId,zoneItems})});const hold=normalizeHold(raw);holds=[...holds.filter(h=>h.id!==hold.id),hold];try{await loadZones(eventId)}catch{/* An accepted hold remains accessible if the subsequent availability refresh fails. */}emit();return hold}
export async function releaseHold(id:string){if(DEMO_MODE)return demo.releaseHold(id);await apiRequest(`/bookings/holds/${id}`,{method:'DELETE'});holds=holds.filter(h=>h.id!==id);emit()}
export async function confirmHold(id:string,contact?:{name?:string;email?:string}){if(DEMO_MODE)return demo.confirmHold(id,contact);throw new Error('Use Razorpay checkout to confirm a real booking')}
export async function refreshBooking(id:string){const raw=await apiRequest<Raw>(`/bookings/${id}`);await readHistory();return raw}
export async function cancelBooking(id:string){if(DEMO_MODE)return demo.cancelBooking(id);await apiRequest(`/bookings/${id}/cancel`,{method:'POST'});await readHistory();if(user?.role==='ADMIN')await accountData();emit()}
export async function saveEvent(record:EventRecord){
 if(DEMO_MODE)return demo.saveEvent(record);validateVenue(record);
 const existing=events.find(e=>e.id===record.id);
 if(existing&&existing.status!=='DRAFT'){if(record.status==='CANCELLED'){await apiRequest(`/events/${record.id}/cancel`,{method:'POST'});await refreshCatalogue();return}throw new Error('Published events cannot change venue, price, admission or schedule. Cancel and create a new event.');}
 let venueId=record.venueId||existing?.venueId;
 const v=venues.find(v=>v.id===venueId),newVenue=!v||v.name!==record.venue||v.city!==record.city||v.address!==record.address||v.latitude!==record.latitude||v.longitude!==record.longitude;
 const capacity=newVenue?(record.venueCapacity||96):Number(v.capacity);
 if(record.admissionMode==='ZONE_PASSES')validateZones(record.zones,capacity);
 if(newVenue){const place=await apiRequest<Raw>('/venues',{method:'POST',body:JSON.stringify({name:record.venue,city:record.city.trim(),address:record.address,capacity,latitude:record.latitude,longitude:record.longitude})});venueId=place.id}
 const start=eventInstant(record),duration=Number.parseFloat(record.duration)||3,end=new Date(start.getTime()+duration*(/minute/i.test(record.duration)?60000:3600000));
 const body={title:record.title,category:record.category,city:record.city.trim(),venueId,startTime:start.toISOString(),endTime:end.toISOString(),salesStartAt:new Date(Date.now()-60000).toISOString(),salesEndAt:new Date(start.getTime()-60000).toISOString(),price:record.admissionMode==='ZONE_PASSES'?Math.min(...record.zones!.map(zone=>zone.price)):record.price,description:record.description,image:record.image,admissionMode:record.admissionMode||'RESERVED_SEATING',zones:record.admissionMode==='ZONE_PASSES'?record.zones:[]};
 const result=await apiRequest<Raw>(existing?`/events/${record.id}`:'/events',{method:existing?'PATCH':'POST',body:JSON.stringify(body)});
 if(record.status==='ON_SALE')await apiRequest(`/events/${result.id}/publish`,{method:'POST'});else if(record.status==='CANCELLED')await apiRequest(`/events/${result.id}/cancel`,{method:'POST'});await refreshCatalogue();
}

export function watchAccount(){if(DEMO_MODE)return()=>{};let busy=false,lastCatalogue=0;const timer=setInterval(async()=>{if(busy||document.visibilityState!=='visible')return;busy=true;try{if(user)await accountData();if(Date.now()-lastCatalogue>60000){await refreshCatalogue();lastCatalogue=Date.now()}syncError=''}catch{syncError='Live updates interrupted; retrying'}finally{busy=false;emit()}},15000);return()=>clearInterval(timer)}

export const getAdmissionNotice=()=>DEMO_MODE?demo.getAdmissionNotice():'';
export const dismissAdmissionNotice=()=>{if(DEMO_MODE)demo.dismissAdmissionNotice()};
