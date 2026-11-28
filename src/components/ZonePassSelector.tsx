import {useEffect,useState,type CSSProperties} from 'react';
import {Armchair,ArrowRight,Check,Clock3,Minus,Plus,RefreshCw,ShieldCheck,Ticket,Users} from 'lucide-react';
import {DEMO_MODE,MAX_SEATS,admissionDescription,calculatePrice,createZoneHold,getAvailabilityStatus,getHold,getUser,getZones,loadZones,releaseHold,useStore,watchZones,type EventRecord,type Hold} from '../lib/store';

const money=(value:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const zoneColors=['#b79045','#8791b6','#a378b6','#6d9b8b','#c48375','#8c83bd'];
export type ZonePassSelectorProps={event:EventRecord;onHeld:(hold:Hold)=>void;onMessage?:(message:string)=>void;onRequireAuth?:()=>void};
export default function ZonePassSelector({event,onHeld,onMessage,onRequireAuth}:ZonePassSelectorProps){
 useStore();
 const initialHold=getHold(event.id),initial=initialHold?.admissionMode==='ZONE_PASSES'?initialHold:undefined;
 const [quantities,setQuantities]=useState<Record<string,number>>(()=>Object.fromEntries((initial?.zoneItems||[]).map(item=>[item.zoneId,item.quantity])));
 const [filter,setFilter]=useState<'all'|'seated'|'standing'>('all');
 const [focused,setFocused]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[,tick]=useState(0);
 useEffect(()=>{const stop=watchZones(event.id),timer=setInterval(()=>tick(value=>value+1),1000);return()=>{stop();clearInterval(timer)}},[event.id]);
 const definitions=event.zones||[],availability=getZones(event.id),connection=getAvailabilityStatus(event.id),currentHold=getHold(event.id),active=currentHold?.admissionMode==='ZONE_PASSES'?currentHold:undefined;
 useEffect(()=>{if(active)setQuantities(Object.fromEntries((active.zoneItems||[]).map(item=>[item.zoneId,item.quantity])))},[active?.id]);
 const verified=DEMO_MODE||(connection.state==='Live'&&connection.updatedAt>0&&Date.now()-connection.updatedAt<15000);
 const allKnown=definitions.length>0&&definitions.every(zone=>availability.some(item=>item.id===zone.id));
 const ready=verified&&allKnown&&event.status==='ON_SALE';
 const count=Object.values(quantities).reduce((sum,value)=>sum+value,0);
 const subtotal=definitions.reduce((sum,zone)=>sum+zone.price*(quantities[zone.id]||0),0),estimate=calculatePrice(subtotal);
 const adjust=(id:string,difference:number)=>{setError('');setQuantities(previous=>({...previous,[id]:Math.max(0,(previous[id]||0)+difference)}))};
 const reserve=async()=>{
  if(active){onHeld(active);return}
  if(busy||!ready)return;
  if(!getUser()){if(onRequireAuth)onRequireAuth();else setError('Sign in to reserve your passes.');return}
  if(count<1||count>MAX_SEATS){setError(`Choose between 1 and ${MAX_SEATS} passes.`);return}
  setBusy(true);setError('');
  try{const hold=await createZoneHold(event.id,definitions.filter(zone=>quantities[zone.id]>0).map(zone=>({zoneId:zone.id,quantity:quantities[zone.id]})));onMessage?.('Your passes are held for checkout.');onHeld(hold)}catch(err){setError((err as Error).message);try{await loadZones(event.id)}catch{/* Keep the error visible and booking disabled while unverified. */}}finally{setBusy(false)}
 };
 const changePasses=async()=>{if(!active||busy)return;setBusy(true);setError('');try{await releaseHold(active.id);setQuantities({});await loadZones(event.id);onMessage?.('Previous hold released. Choose your passes again.')}catch(err){setError((err as Error).message)}finally{setBusy(false)}};
 return <section className="zone-selector" aria-label="Choose your zone passes">
  <div className="zone-selector-heading"><div><span className="eyebrow purple">YOUR EXPERIENCE, YOUR ZONE</span><h2>Choose how you experience it.</h2><p>Compare ticket categories, choose your zone, and add your guests.</p></div><span className="zone-admission-badge"><Ticket size={15}/> Zone entry passes</span></div>
  <div className="zone-pass-layout">
   <div className="zone-experience-panel surface">
    <div className="zone-diagram-title"><div><span className="eyebrow">A LITTLE CLOSER TO THE MOMENT</span><h3>Explore the venue zones.</h3></div><Users size={23}/></div>
    <figure className="zone-venue-diagram" aria-label="Schematic zone layout. No assigned seats. This diagram does not show exact distances.">
     <div className="zone-diagram-stage"><span>THE STAGE</span><i/></div>
     <div className="zone-diagram-bands">{definitions.map((zone,index)=><button type="button" aria-label={`View ${zone.name} tickets`} aria-controls={`ticket-${zone.id}`} onClick={()=>{setFilter('all');setFocused(zone.id);requestAnimationFrame(()=>document.getElementById(`ticket-${zone.id}`)?.focus())}} className={`zone-diagram-band ${focused===zone.id?'focused':''}`} style={{'--zone-color':zoneColors[index%zoneColors.length]} as CSSProperties} key={zone.id}><b>{zone.name}</b><span>{zone.admissionType==='FIRST_COME_SEATED'?'FIRST-COME SEATED':'STANDING'}</span><small>{money(zone.price)}</small></button>)}</div>
     <figcaption>Illustrative zone plan · not to scale. Tap a category to see its ticket details.</figcaption>
    </figure>
    <div className="zone-arrival-note"><Armchair size={20}/><div><b>A zone pass, without an assigned seat.</b><p>First-come seated zones let you choose a seat within your zone on arrival. Standing zones do not include seating. Arrive early for your preferred spot.</p></div></div>
    <div className="zone-assurance"><ShieldCheck size={16}/><span>Capacity checked when your hold is accepted</span></div>
   </div>
   <div className="zone-pass-options">
    <div className="zone-pass-list-heading"><h3>Ticket categories</h3><span>Up to {MAX_SEATS} per booking</span></div>
    <div className="ticket-filter-tabs" aria-label="Filter ticket admission">{([['all','All tickets'],['seated','Seated'],['standing','Standing']] as const).map(([value,label])=><button type="button" aria-pressed={filter===value} className={filter===value?'active':''} key={value} onClick={()=>setFilter(value)}>{label}<small>{definitions.filter(zone=>value==='all'||(value==='seated'?zone.admissionType==='FIRST_COME_SEATED':zone.admissionType==='STANDING')).length}</small></button>)}</div>
    {!definitions.length&&<p className="error-box" role="alert">Pass zones are not configured for this event. Booking is unavailable.</p>}
    {!definitions.some(zone=>filter==='all'||(filter==='seated'?zone.admissionType==='FIRST_COME_SEATED':zone.admissionType==='STANDING'))&&<p className="demo-callout">This event has no {filter} tickets. Choose another admission type to view available categories.</p>}
    {definitions.filter(zone=>filter==='all'||(filter==='seated'?zone.admissionType==='FIRST_COME_SEATED':zone.admissionType==='STANDING')).map((zone)=>{const index=definitions.indexOf(zone);
     const live=availability.find(item=>item.id===zone.id),quantity=quantities[zone.id]||0,owned=active?.zoneItems?.find(item=>item.zoneId===zone.id)?.quantity||0;
     const available=ready&&live?live.available:0,limit=available+owned,soldOut=ready&&live&&limit===0;
     return <article id={`ticket-${zone.id}`} tabIndex={-1} className={`zone-pass-card ${quantity?'selected':''} ${soldOut?'sold-out':''}`} style={{'--zone-color':zoneColors[index%zoneColors.length]} as CSSProperties} key={zone.id}>
      <div className="zone-pass-card-top"><span className="zone-pass-kicker">{zone.admissionType==='STANDING'?<Users size={14}/>:<Armchair size={14}/>} {zone.admissionType==='STANDING'?'STANDING ZONE':'SEATED ZONE'}</span>{quantity>0&&<span className="zone-selected-mark"><Check size={12}/> Selected</span>}</div>
      <div className="zone-pass-card-title"><div><h4>{zone.name}</h4><p>{admissionDescription(zone.admissionType)}</p></div><div className="zone-pass-price"><b>{money(zone.price)}</b><span>per person</span></div></div>
      <p className="ticket-inclusion">{zone.description || (zone.admissionType==='STANDING'?'Standing-only access. No chair or numbered seat is included.':'Seated zone admission. Select an available chair when you arrive; no seat number is assigned.')}</p><div className="zone-pass-card-bottom"><span className={soldOut?'zone-remaining sold':'zone-remaining'}>{!ready?'Checking availability…':soldOut?'Sold out':`${available.toLocaleString()} available`}{owned>0&&ready&&<small>{owned} held for you</small>}</span><div className="zone-quantity" role="group" aria-label={`${zone.name} pass quantity`}><button type="button" aria-label={`Remove one ${zone.name} pass`} disabled={busy||!!active||quantity===0} onClick={()=>adjust(zone.id,-1)}><Minus size={16}/></button><output aria-label={`${zone.name} quantity`} aria-live="polite">{quantity}</output><button type="button" aria-label={`Add one ${zone.name} pass`} disabled={busy||!!active||!ready||quantity>=limit||count>=MAX_SEATS} onClick={()=>adjust(zone.id,1)}><Plus size={16}/></button></div></div>
     </article>;
    })}
    {!ready&&definitions.length>0&&<div className="zone-unverified" role="status"><RefreshCw size={16}/><div><b>{DEMO_MODE?'Passes are unavailable.':'Verifying pass availability'}</b><p>{DEMO_MODE?'This event is not currently on sale.':'Booking stays paused until availability is confirmed. We will retry automatically.'}</p><button type="button" className="text-button" onClick={async()=>{try{await loadZones(event.id)}catch(err){setError((err as Error).message)}}}>Refresh availability</button></div></div>}
    {active&&<div className="zone-existing-hold"><Clock3 size={17}/><div><b>Your passes are already held.</b><p>Continue with your reservation. To change quantities, release this hold first; those passes will become available to others.</p><button className="text-button" type="button" disabled={busy} onClick={changePasses}>Release hold & change passes</button></div></div>}
    <details className="ticket-rules surface"><summary>Entry and seating rules</summary><ul><li>Each pass admits one guest to the named category only.</li><li>Seated categories are first come, first served within the zone. Adjacent chairs are not guaranteed.</li><li>Standing categories do not include a chair. Contact the organizer for accessibility arrangements.</li><li>All fees appear in the order summary before payment.</li></ul></details><div className="zone-selection-summary surface"><div><span>{count?`${count} ${count===1?'pass':'passes'} ${active?'held for you':'selected'}`:'Your night starts here'}</span><b>{money(subtotal)}<small> + fees & applicable taxes</small></b></div><button type="button" className="button primary" disabled={busy||!active&&(!ready||count<1||count>MAX_SEATS)} onClick={reserve}>{busy?'Please wait…':active?'Continue to checkout':'Continue'}<ArrowRight size={17}/></button>{count>0&&<div className="zone-summary-items">{definitions.filter(zone=>quantities[zone.id]>0).map(zone=><span key={zone.id}>{zone.name} × {quantities[zone.id]}<b>{money(zone.price*quantities[zone.id])}</b></span>)}</div>}{count>0&&<p>{active?'Hold total':'Estimated total'} {money(active?.total??estimate.total)} · {active?'Complete payment before your hold expires.':'final amount is confirmed with your hold.'}</p>}</div>
    {error&&<p className="error-box" role="alert">{error}</p>}
    <p className="zone-checkout-note"><Clock3 size={13}/> A successful hold reserves your passes for 10 minutes. {DEMO_MODE?'Demo only. No real admission or payment.':'Your selection is confirmed only after payment succeeds.'}</p>
   </div>
  </div>
 </section>;
}
