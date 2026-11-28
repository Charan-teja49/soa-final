import {concertShowcaseZones,defaultMoviePricing} from '../lib/experience';
import {useState,type FormEvent} from 'react';
import {Armchair,Check,MapPin,Plus,Ticket,Trash2,Users} from 'lucide-react';
import {DEMO_MODE,saveEvent,getCities,getVenues,type EventRecord,type ZoneDefinition,type AdmissionMode} from '../lib/store';
import {validCoordinates} from '../lib/locations';
import {validateZones} from '../lib/admission';

const zoneId=()=>crypto.randomUUID();
const initialZones=():ZoneDefinition[]=>concertShowcaseZones(crypto.randomUUID());
export default function CreatorEventForm({event,onClose,onMessage}:{event:EventRecord|null;onClose:()=>void;onMessage:(message:string)=>void}){
 const venues=getVenues();
 const [form,setForm]=useState({title:event?.title||'',category:event?.category||'Music',city:event?.city||'',venue:event?.venue||'',venueId:event?.venueId||'',address:event?.address||'',latitude:event?.latitude?.toString()||'',longitude:event?.longitude?.toString()||'',date:event?.date.slice(0,10)||new Date(Date.now()+14*86400000).toISOString().slice(0,10),time:event?.time||'7:00 PM',price:event?.price||799,description:event?.description||'',status:event?.status||'ON_SALE',image:event?.image||'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200',admissionMode:(event?.category==='Movies'?'RESERVED_SEATING':'ZONE_PASSES') as AdmissionMode,venueCapacity:event?.venueCapacity||venues.find(v=>v.id===event?.venueId)?.capacity||96});
 const [durationMinutes,setDurationMinutes]=useState(event?.duration ? (/minute/i.test(event.duration) ? Number.parseFloat(event.duration) : Number.parseFloat(event.duration)*60) : 180);
 const [moviePricing,setMoviePricing]=useState(event?.moviePricing || {...defaultMoviePricing});
 const [screen,setScreen]=useState(event?.screen || 'Screen 1 · 2D');
 const [zones,setZones]=useState<ZoneDefinition[]>(()=>event?.zones?.length?event.zones.map(zone=>({...zone})):initialZones());
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const immutable=!!event&&event.status!=='DRAFT';
 const zoneMode=form.admissionMode==='ZONE_PASSES';
 const totalCapacity=zones.filter((zone,index)=>!zone.sharedArea||zones.findIndex(other=>other.sharedArea===zone.sharedArea)===index).reduce((sum,zone)=>sum+zone.capacity,0);
 const field=(key:keyof typeof form,value:string|number)=>setForm(previous=>({...previous,[key]:value,...(key==='category'?{admissionMode:value==='Movies'?'RESERVED_SEATING':'ZONE_PASSES'}:{})}));
 const updateZone=(id:string,patch:Partial<ZoneDefinition>)=>setZones(zones.map(zone=>zone.id===id?{...zone,...patch}:zone));
 const chooseVenue=(id:string)=>{const venue=venues.find(v=>v.id===id);if(venue)setForm({...form,venueId:id,venue:venue.name,city:venue.city,address:venue.address,latitude:venue.latitude?.toString()||'',longitude:venue.longitude?.toString()||'',venueCapacity:venue.capacity});else setForm({...form,venueId:'',venue:'',address:'',latitude:'',longitude:'',venueCapacity:96})};
 const submit=async(e:FormEvent)=>{
  e.preventDefault();if(busy)return;setError('');
  if((form.latitude===''||form.longitude==='')&&(form.latitude!==''||form.longitude!=='')){setError('Enter both latitude and longitude, or leave both blank.');return}
  if(form.latitude!==''&&!validCoordinates({latitude:Number(form.latitude),longitude:Number(form.longitude)})){setError('The venue pin is outside the valid coordinate range.');return}
  if(new Date(`${form.date}T23:59:00+05:30`).getTime()<Date.now()){setError('Choose a future event date.');return}
  try{if(zoneMode&&!immutable)validateZones(zones,form.venueCapacity)}catch(err){setError((err as Error).message);return}
  setBusy(true);
  try{
   await saveEvent({...event,...form,screen:zoneMode?undefined:screen,moviePricing:zoneMode?undefined:moviePricing,venueId:form.venueId||undefined,latitude:form.latitude===''?undefined:Number(form.latitude),longitude:form.longitude===''?undefined:Number(form.longitude),id:event?.id||`event-${Date.now()}`,date:form.date,duration:`${durationMinutes} minutes`,language:event?.language||'Telugu, English',age:event?.age||'All ages',accent:event?.accent||'#7651d0',status:form.status as EventRecord['status'],price:zoneMode?Math.min(...zones.map(zone=>zone.price)):Math.min(...Object.values(moviePricing)),zones:zoneMode?zones.map(zone=>({...zone,name:zone.name.trim(),description:zone.description?.trim()})):undefined});
   onMessage(event?'Event updated':'Event created');onClose();
  }catch(err){setError((err as Error).message)}finally{setBusy(false)}
 };
 return <form className="event-form" onSubmit={submit}>
  {immutable&&<p className="demo-callout">Published events protect existing reservations: admission mode, zones, capacities, venue, pricing and schedule cannot change. You can cancel the event; any eligible captured payment is reconciled for refund.</p>}
  <fieldset disabled={immutable||busy} style={{border:0,padding:0,margin:0,display:'grid',gap:18}}>
   <div className="creator-format-selector"><label className={zoneMode?'active':''}><input type="radio" name="experience-type" checked={zoneMode} onChange={()=>field('category','Music')}/><Users/><b>Live event</b><small>Ticket categories · first-come seating / standing</small></label><label className={!zoneMode?'active':''}><input type="radio" name="experience-type" checked={!zoneMode} onChange={()=>field('category','Movies')}/><Armchair/><b>Movie screening</b><small>Screen, exact seats and cinema ticket prices</small></label></div><label>{zoneMode?'Event title':'Movie title'}<input required minLength={3} maxLength={180} value={form.title} onChange={e=>field('title',e.target.value)}/></label>
   <label>Duration (minutes)<input type="number" min="1" max="10080" required value={durationMinutes} onChange={e=>setDurationMinutes(Number(e.target.value))}/></label>
   <div className="form-grid"><label>Category<select value={form.category} onChange={e=>field('category',e.target.value)}>{['Music','Comedy','Sports','Theatre','Festivals','Workshops','Movies'].map(c=><option key={c}>{c}</option>)}</select></label><label>Performance location<select value={form.venueId} onChange={e=>chooseVenue(e.target.value)}><option value="">Enter location manually</option>{venues.map(v=><option key={v.id} value={v.id}>{v.name} · {v.city}</option>)}</select></label></div>
   <section className="surface form-section" style={{margin:0}}>
    <h2><MapPin size={18}/> Where is it happening?</h2><p className="muted">Choose a suggestion or type any city. Add the exact venue pin for in-page distance tracking.</p>
    <div className="form-grid"><label>City / place<input required maxLength={100} list="creator-city-list" value={form.city} onChange={e=>field('city',e.target.value)} placeholder="Enter any city or town"/><datalist id="creator-city-list">{getCities().map(city=><option key={city} value={city}/>)}</datalist></label><label>Venue name<input required maxLength={180} value={form.venue} onChange={e=>field('venue',e.target.value)}/></label></div>
    <label style={{marginTop:16}}>Full venue address<textarea required maxLength={500} value={form.address} onChange={e=>field('address',e.target.value)} rows={2}/></label>
    <div className="form-grid"><label>Venue latitude<input type="number" step="any" min="-90" max="90" value={form.latitude} onChange={e=>field('latitude',e.target.value)} placeholder="16.5062"/></label><label>Venue longitude<input type="number" step="any" min="-180" max="180" value={form.longitude} onChange={e=>field('longitude',e.target.value)} placeholder="80.6480"/></label></div>
    <p className="fineprint" style={{marginTop:13}}>Verify the address, actual capacity and accessibility before publishing. Movie screenings use a numbered cinema layout; live events use category capacities.</p>
   </section>
   <section className="creator-admission-section surface form-section" style={{margin:0}}>
    <h2><Ticket size={18}/> How will guests attend?</h2><p className="muted">Admission follows the experience type and is locked after publishing.</p>
    <div className="admission-policy"><b>{zoneMode?'Zone admission':'Numbered cinema seats'}</b><p>{zoneMode?'Guests choose a ticket category and quantity. Set each category to seated first come, first served, or standing. No seat map is shown.':'Guests choose exact row and seat numbers on the cinema seating plan. Live-event zone tickets are not used for movie screenings.'}</p></div>
    {!zoneMode&&<><label>Screen / format<input required maxLength={80} value={screen} onChange={e=>setScreen(e.target.value)} placeholder="Screen 1 · 2D"/></label><label>Cinema capacity<input type="number" min={1} max={312} required value={form.venueCapacity} readOnly={!!form.venueId} onChange={e=>field('venueCapacity',Number(e.target.value))}/></label><div className="form-grid">{(['Classic','Prime','Recliner'] as const).map(tier=><label key={tier}>{tier} ticket price (INR)<input type="number" required min={1} max={100000} step={1} value={moviePricing[tier]} onChange={e=>setMoviePricing({...moviePricing,[tier]:Number(e.target.value)})}/></label>)}</div><p className="fineprint">Classic rows A–B, Prime rows C–F and Recliner rows G onwards. Only configured rows within the cinema capacity are shown.</p></>}
    {zoneMode&&<>
     <div className="zone-capacity-heading"><label>Total venue capacity<input type="number" required min={1} max={50000} step={1} readOnly={!!form.venueId} value={form.venueCapacity} onChange={e=>field('venueCapacity',Number(e.target.value))}/><small>{form.venueId?'Capacity comes from the selected venue.':'The maximum number of guests this venue can safely admit.'}</small></label><div className={totalCapacity>form.venueCapacity?'zone-capacity-total over':'zone-capacity-total'}><span>ZONE ALLOCATION</span><b>{totalCapacity.toLocaleString()} / {Number(form.venueCapacity).toLocaleString()}</b><small>{totalCapacity>form.venueCapacity?'Exceeds venue capacity':`${form.venueCapacity-totalCapacity} places unallocated`}</small></div></div>
     <div className="creator-zone-list">{zones.map((zone,index)=><div className="creator-zone-row" key={zone.id}>
      <div className="creator-zone-row-heading"><b>Ticket category {index+1}</b><button type="button" className="icon-btn" aria-label={`Remove ${zone.name||`zone ${index+1}`}`} title="Remove zone" disabled={zones.length===1} onClick={()=>setZones(zones.filter(item=>item.id!==zone.id))}><Trash2 size={15}/></button></div>
      <div className="form-grid"><label>Zone name<input required maxLength={60} value={zone.name} placeholder="Silver, Gold, Fan pit…" onChange={e=>updateZone(zone.id,{name:e.target.value})}/></label><label>Admission type<select value={zone.admissionType} onChange={e=>updateZone(zone.id,{admissionType:e.target.value as ZoneDefinition['admissionType']})}><option value="FIRST_COME_SEATED">Seated · first come, first served</option><option value="STANDING">Standing · no assigned seat</option></select></label><label>What this ticket includes<input maxLength={240} value={zone.description || ''} onChange={e=>updateZone(zone.id,{description:e.target.value})} placeholder="Entry to this zone; seating / standing details"/></label><label>Price per pass (INR)<input type="number" required min={1} max={100000} step={1} value={zone.price} onChange={e=>updateZone(zone.id,{price:Number(e.target.value)})}/></label>{DEMO_MODE&&<label>Shared area (optional)<input value={zone.sharedArea||''} placeholder="e.g. Main floor" onChange={e=>updateZone(zone.id,{sharedArea:e.target.value||undefined})}/></label>}<label>Zone capacity<input type="number" required min={1} max={50000} step={1} value={zone.capacity} onChange={e=>updateZone(zone.id,{capacity:Number(e.target.value)})}/></label></div>
     </div>)}</div>
     <button className="button secondary small" type="button" disabled={zones.length>=12} onClick={()=>setZones([...zones,{id:zoneId(),name:'',price:999,capacity:20,admissionType:'STANDING'}])}><Plus size={15}/> Add ticket category</button>
     <p className="zone-explanation">First-come seated passes reserve admission to a seated zone, with a seat chosen on arrival. Standing passes have no seat. Neither pass assigns a row or seat number.</p>
    </>}
   </section>
   <div className="form-grid"><label>Event date<input required type="date" value={form.date} onChange={e=>field('date',e.target.value)}/></label><label>Start time<input required pattern="[0-9]{1,2}:[0-9]{2} [AaPp][Mm]" value={form.time} onChange={e=>field('time',e.target.value)} placeholder="7:00 PM"/></label><label>Artwork URL<input type="url" required pattern="https://.*" value={form.image} onChange={e=>field('image',e.target.value)}/></label></div>
   <label>Description<textarea required minLength={20} maxLength={10000} rows={4} value={form.description} onChange={e=>field('description',e.target.value)}/></label>
  </fieldset>
  <label>Publishing status<select disabled={busy||event?.status==='CANCELLED'} value={form.status} onChange={e=>field('status',e.target.value)}>{!immutable&&<><option value="DRAFT">Draft</option><option value="ON_SALE">Published · On sale</option></>}{immutable&&event?.status!=='CANCELLED'&&<option value={event?.status}>Current · {event?.status}</option>}<option value="CANCELLED">Cancelled</option></select></label>
  {error&&<p className="error-box" role="alert">{error}</p>}
  <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Back to events</button><button className="button primary" disabled={busy||event?.status==='CANCELLED'||immutable&&form.status!=='CANCELLED'}>{busy?'Saving…':'Save event'}<Check size={15}/></button></div>
 </form>;
}


