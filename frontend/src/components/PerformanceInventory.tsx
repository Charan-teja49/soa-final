import {useEffect,useState} from 'react';
import {events,getSeats,getZones,watchSeats,useStore} from '../lib/store';
import {isMovie} from '../lib/experience';

export default function PerformanceInventory(){
  useStore();
  const shows=events.filter(show=>show.status==='ON_SALE');
  const [id,setId]=useState('');
  const show=shows.find(item=>item.id===id)??shows[0];
  const [,refresh]=useState(0);
  useEffect(()=>{
    if(!show)return;
    const stop=watchSeats(show.id);
    const timer=setInterval(()=>refresh(value=>value+1),5000);
    return ()=>{stop();clearInterval(timer)};
  },[show?.id]);
  if(!show)return <p>No performances on sale.</p>;
  const seats=getSeats(show.id);
  const rows=isMovie(show)?[...new Set(seats.map(seat=>seat.tier))].map(name=>{
    const group=seats.filter(seat=>seat.tier===name);
    return {name,available:group.filter(s=>s.status==='available').length,held:group.filter(s=>s.status==='mine'||s.status==='held').length,sold:group.filter(s=>s.status==='sold').length};
  }):getZones(show.id);
  return <section className="surface form-section"><h2>Performance inventory</h2><label>Performance<select value={show.id} onChange={e=>setId(e.target.value)}>{shows.map(item=><option key={item.id} value={item.id}>{item.title} · {item.venue} · {item.date.slice(0,10)} · {item.time}</option>)}</select></label><div className="table-scroll"><table><thead><tr><th>Section</th><th>Available</th><th>Held</th><th>Sold</th></tr></thead><tbody>{rows.map(row=><tr key={row.name}><th>{row.name}</th><td>{row.available}</td><td>{row.held}</td><td>{row.sold}</td></tr>)}</tbody></table></div></section>;
}
