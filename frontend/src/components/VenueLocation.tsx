import {useEffect,useRef,useState} from 'react';
import {MapPin,Navigation,LocateFixed,Square,ExternalLink} from 'lucide-react';
import {distanceKm,mapUrl,validCoordinates,type Coordinates} from '../lib/locations';
import type {EventRecord} from '../lib/store';

export default function VenueLocation({event}:{event:EventRecord}) {
  const [position,setPosition]=useState<Coordinates>();
  const [accuracy,setAccuracy]=useState(0),[updated,setUpdated]=useState<number>();
  const [tracking,setTracking]=useState(false),[error,setError]=useState('');
  const watch=useRef<number|undefined>(undefined);
  const stop=()=>{if(watch.current!==undefined)navigator.geolocation.clearWatch(watch.current);watch.current=undefined;setTracking(false)};
  useEffect(()=>()=>{if(watch.current!==undefined)navigator.geolocation.clearWatch(watch.current)},[]);
  const start=()=>{
    setError('');if(!navigator.geolocation){setError('Location is not supported. Use Open directions instead.');return}
    if(!window.isSecureContext){setError('Location needs HTTPS or localhost. Open directions remains available.');return}
    setTracking(true);
    watch.current=navigator.geolocation.watchPosition(p=>{setPosition({latitude:p.coords.latitude,longitude:p.coords.longitude});setAccuracy(p.coords.accuracy);setUpdated(p.timestamp)},e=>{stop();setError(e.code===1?'Location permission was denied. You can still open directions.':e.code===3?'Location timed out. Try again outdoors or open directions.':'Your position is unavailable. Try again or open directions.')},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  };
  const point=validCoordinates(event)?event:undefined;
  return <section className="venue-location surface"><div className="venue-location-head"><MapPin/><div><h3>{event.venue}</h3><p>{event.address}, {event.city}</p></div></div>
    {point&&<iframe title={`Map of ${event.venue}`} loading="lazy" referrerPolicy="no-referrer" src={`https://www.openstreetmap.org/export/embed.html?bbox=${point.longitude-.012},${point.latitude-.007},${point.longitude+.012},${point.latitude+.007}&layer=mapnik&marker=${point.latitude},${point.longitude}`} />}
    <div className="location-actions"><a className="button secondary" href={mapUrl(event)} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Open venue map</a><a className="button primary" href={mapUrl(event,true)} target="_blank" rel="noopener noreferrer"><Navigation size={15}/> Open directions</a></div>
    <div className="location-tracker"><div><b>Distance to the venue</b><p className="muted">{point?'With your permission, update your distance while this page is open.':'The creator has not added a map pin. Directions can use the venue address.'}</p></div>{point&&<button className="button secondary" type="button" onClick={tracking?stop:start}>{tracking?<Square size={14}/>:<LocateFixed size={15}/>} {tracking?'Stop tracking':'Use my location'}</button>}</div>
    {position&&point&&<div className="distance-reading" role="status"><b>{distanceKm(position,point).toFixed(2)} km</b><span>Straight-line distance · not road distance or ETA</span><small>{tracking?'Live updates on':'Tracking stopped'} · GPS accuracy ±{Math.round(accuracy)} m · Updated {updated&&new Date(updated).toLocaleTimeString()}</small></div>}
    {error&&<p className="error-box" role="alert">{error}</p>}
    <p className="fineprint location-privacy">Your live coordinates stay in this page and are not sent to StageFront or organizers. Stop tracking at any time. Google Maps provides road directions and travel estimates separately. Venue maps are provided by OpenStreetMap.</p>
  </section>;
}
