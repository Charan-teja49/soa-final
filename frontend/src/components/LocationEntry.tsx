import {useState} from 'react';
import {MapPin,ArrowRight} from 'lucide-react';

export default function LocationEntry({current,places,onChoose}:{current:string;places:string[];onChoose:(city:string)=>void}){
  const [draft,setDraft]=useState('');
  const clean=draft.trim().replace(/\s+/g,' ');
  const matches=places.filter(place=>place.toLowerCase().includes(clean.toLowerCase()));
  return <div className="location-entry">
    <form onSubmit={event=>{event.preventDefault();if(clean)onChoose(places.find(place=>place.toLowerCase()===clean.toLowerCase())??clean)}}>
      <label htmlFor="custom-location">City or town<input id="custom-location" autoFocus autoComplete="address-level2" maxLength={100} value={draft} onChange={event=>setDraft(event.target.value)} placeholder="Type any city or town"/></label>
      <button className="button primary" disabled={!clean}>Use location <ArrowRight size={16}/></button>
    </form>
    <p className="muted">Current location · {current}</p>
    {matches.length>0&&<div className="location-suggestions">{matches.map(place=><button key={place} onClick={()=>onChoose(place)}><MapPin size={15}/>{place}</button>)}</div>}
  </div>;
}
