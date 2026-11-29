import Feedback from './components/Feedback';
import EventReviews from './components/EventReviews';
import LocationEntry from './components/LocationEntry';
import PerformanceInventory from './components/PerformanceInventory';
import {demoRefund, refundTerms} from './lib/demo-store';
import CataloguePagination, { cataloguePage, CATALOGUE_PAGE_SIZE, pageSearch } from './components/CataloguePagination';
import './catalogue.css';
import {isMovie} from './lib/experience';
import {eventFinished,eventBookable,eventLabel} from './lib/event-lifecycle';
import ZonePassSelector from './components/ZonePassSelector';
import PaymentMethodSelector from './components/PaymentMethodSelector';
import {blankDemoPaymentDetails} from './lib/demo-payment';
import { paymentButtonLabel,type PaymentMethod } from './lib/payment-methods';
import UserManagement from './components/UserManagement';
import VenueManagement from './components/VenueManagement';
import CreatorEventForm from './components/CreatorEventForm';
import PaymentHistory from './components/PaymentHistory';
import { payWithRazorpay } from './lib/razorpay';
import { apiRequest } from './lib/transport';
import AuthScreen from './components/AuthScreen';
import VenueLocation from './components/VenueLocation';
import { validCoordinates } from './lib/locations';
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import { Film, ArrowLeft, ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock3, Heart, MapPin, Search, Sun, Moon, Ticket, Music2, Mic2, Trophy, Drama, Sparkles, SlidersHorizontal, X, Menu, CalendarDays, ShieldCheck, Users, Plus, Minus, Accessibility, LayoutGrid, List, LogOut, UserRound, Settings2, BarChart3, Eye, Download, CircleAlert, CreditCard, LockKeyhole, Armchair, Bookmark, Globe2, Mail, CircleHelp } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { events, DEMO_MODE, initialize, getConnection, watchAccount, becomeAdmin, getAvailabilityStatus, watchSeats, authenticate, getCities, useStore, getUser, setDemoUser, logout, getSaved, toggleSaved, getSeats, getHold, getHoldById, updateProfile, canCancelBooking, createHold, releaseHold, getBookings, getAllBookings, getAdmissionNotice, dismissAdmissionNotice, confirmDemoPayment, sendDemoBookingConfirmation, confirmHold, cancelBooking, saveEvent, formatAdmissionSummary, getBookingQuantity, getHoldSubtotal, admissionDescription, eventInstant, type EventRecord, type Booking } from './lib/store';

const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
const reservationPath=(e:EventRecord)=>`/events/${e.id}/${isMovie(e)?'seats':'passes'}`;
const dateLabel=(s:string,opts?:Intl.DateTimeFormatOptions)=>new Date(s).toLocaleDateString('en-IN',opts||{day:'numeric',month:'short'});
const categories=[{name:'All events',icon:Sparkles},{name:'Movies',icon:Film},{name:'Music',icon:Music2},{name:'Comedy',icon:Mic2},{name:'Sports',icon:Trophy},{name:'Theatre',icon:Drama},{name:'Festivals',icon:Sparkles},{name:'Workshops',icon:Users}];
const cities=['Hyderabad','Bengaluru','Mumbai','Chennai','Delhi','Vijayawada','Guntur'];
let toastFn=(message:string)=>{void message};
const toast=(message:string)=>toastFn(message);

function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}){
 const panel=useRef<HTMLDivElement>(null); const previous=useRef<Element|null>(null);
 useEffect(()=>{previous.current=document.activeElement; const old=document.body.style.overflow;document.body.style.overflow='hidden';(panel.current?.querySelector<HTMLElement>('button,input,select,a[href],textarea')||panel.current)?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();if(e.key==='Tab'){const all=panel.current?.querySelectorAll<HTMLElement>('button,input,select,a[href],textarea,[tabindex="0"]');if(all?.length){const first=all[0],last=all[all.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}};document.addEventListener('keydown',key);return()=>{document.body.style.overflow=old;document.removeEventListener('keydown',key);(previous.current as HTMLElement)?.focus?.()}},[]);
 return <div className="modal-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div ref={panel} className={`modal ${wide?'wide':''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}><div className="modal-head"><h2>{title}</h2><button className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={20}/></button></div>{children}</div></div>
}

function App(){
 useStore(); const connection=getConnection(); useEffect(()=>{void initialize()},[]); const [theme,setTheme]=useState(()=>localStorage.getItem('sf-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
 const [message,setMessage]=useState('');const [cityOpen,setCityOpen]=useState(false);const [info,setInfo]=useState('');
 const [city,setCity]=useState(()=>localStorage.getItem('sf-city')||'Hyderabad'); const [mobile,setMobile]=useState(false);
 const location=useLocation();const navigate=useNavigate(); const [search,setSearch]=useState(''); const user=getUser();useEffect(()=>watchAccount(),[user?.id]);
 const navigationType=useNavigationType(); const history=useRef<string[]>([]);const last=useRef('');const scrolls=useRef(new Map<string,number>());
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('sf-theme',theme)},[theme]);
 useEffect(()=>{toastFn=setMessage},[]);useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),3000);return()=>clearTimeout(t)},[message]);
 useEffect(()=>{const path=location.pathname+location.search;const routeChanged=last.current.split('?' )[0]!==location.pathname;if(last.current&&last.current!==path&&navigationType!=='REPLACE')history.current.push(last.current);last.current=path;setMobile(false);if(routeChanged||navigationType==='POP')window.scrollTo({top:scrolls.current.get(path)||0});const save=()=>scrolls.current.set(path,window.scrollY);window.addEventListener('scroll',save,{passive:true});return()=>window.removeEventListener('scroll',save)},[location.pathname,location.search]);
 const back=()=>{
  const current=location.pathname+location.search;let target=history.current.pop();
  while(target&&(target===current||target.startsWith('/checkout/')&&!getHoldById(target.split('/')[2]?.split('?')[0]||'')))target=history.current.pop();
  if(target){last.current='';navigate(target);return}
  const p=location.pathname;
  if(p.startsWith('/checkout/')){const hold=getHoldById(p.split('/')[2]||'');const event=events.find(e=>e.id===hold?.eventId);navigate(event?reservationPath(event):'/events');return}
  navigate(/\/(seats|passes)$/.test(p)?p.replace(/\/(seats|passes)$/,''):p.startsWith('/admin/')?'/admin':p.startsWith('/events/')?'/events':p.startsWith('/booking/')?'/bookings':'/');
 };

 const searchSubmit=(e:FormEvent)=>{e.preventDefault();navigate(`/events?q=${encodeURIComponent(search)}&city=${encodeURIComponent(city)}`)};
 return <>
 <header className="site-header"><div className="header-inner"><Link to="/" className="brand" aria-label="StageFront home"><span className="brand-mark"><Ticket size={22}/></span>stagefront<span className="brand-period">.</span></Link><button className="city-button" onClick={()=>setCityOpen(true)}><MapPin size={16}/><span>{city}</span><ChevronDown size={14}/></button><form onSubmit={searchSubmit} className="header-search"><Search size={17}/><input aria-label="Search events, artists, venues" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search events, artists, venues..."/><kbd>↵</kbd></form><nav className="header-actions"><button className="icon-btn theme-switch" aria-label={theme==='light'?'Switch to dark mode':'Switch to light mode'} onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?<Moon size={19}/>:<Sun size={19}/>}</button>{user&&user.role!=='CUSTOMER'&&<Link className="bookings-link" to="/admin"><BarChart3 size={18}/><span>Workspace</span></Link>}{user?<Link to="/profile" className="avatar" aria-label="Open profile">{user.name.charAt(0)}</Link>:<Link className="button small dark" to="/login">Sign in <ArrowUpRight size={14}/></Link>}<button aria-label="Toggle navigation" aria-expanded={mobile} className="icon-btn mobile-menu" onClick={()=>setMobile(!mobile)}><Menu size={21}/></button></nav></div></header>
 {mobile&&<nav className="mobile-nav" aria-label="Mobile navigation"><NavLink to="/" end>Discover</NavLink><NavLink to="/movies">Movies</NavLink><NavLink to="/events">Events</NavLink><NavLink to="/upcoming">Upcoming events</NavLink><NavLink to="/finished">Finished events</NavLink><NavLink to="/bookings">My tickets</NavLink><Link to="/profile">Account</Link></nav>}
 {!location.pathname.startsWith('/admin')&&<div className="subnav"><div className="container subnav-inner"><nav aria-label="Explore"><NavLink to="/" end>Discover</NavLink><NavLink to="/movies">Movies</NavLink><NavLink to="/events">Events</NavLink><NavLink to="/upcoming">Upcoming events</NavLink><NavLink to="/finished">Finished events</NavLink><NavLink to="/bookings">My tickets</NavLink></nav></div></div>}
 <main>{getAdmissionNotice()&&<div className="container migration-notice" role="status"><span>{getAdmissionNotice()}</span><button className="text-button" onClick={dismissAdmissionNotice}>Dismiss</button></div>}{(/^\/checkout\//.test(location.pathname)||/\/(seats|passes)$/.test(location.pathname))&&<div className="container back-row"><button className="back-button" onClick={back}><ArrowLeft size={15}/>{location.pathname.startsWith('/checkout/')?'Review selection':'Performance details'}</button></div>}<>{connection.loading?<div className="container empty-state" role="status"><h2>Connecting to StageFront…</h2><p>Loading the event catalogue securely.</p></div>:connection.error?<div className="container empty-state"><h2>StageFront is temporarily unavailable.</h2><p role="alert">{connection.error}</p><p className="muted">Start the complete project with npm run dev, then retry. The booking services must be ready before reservations open.</p><button className="button primary" onClick={()=>void initialize()}>Try again</button></div>:<Routes><Route path="/feedback" element={getUser() ? <Feedback key={getUser()!.id} userId={getUser()!.id}/> : <AuthRequired returnTo="/feedback"/>}/><Route path="/" element={<Home city={city}/>}/><Route path="/events" element={<EventList city={city}/>}/><Route path="/upcoming" element={<UpcomingEvents/>}/><Route path="/finished" element={<FinishedEvents city={city}/>}/><Route path="/movies" element={<EventList city={city} movies/>}/><Route path="/events/:id" element={<EventDetails/>}/><Route path="/events/:id/seats" element={<SeatSelection/>}/><Route path="/events/:id/passes" element={<SeatSelection/>}/><Route path="/checkout/:id" element={<Checkout/>}/><Route path="/booking/:id" element={<BookingDetails/>}/><Route path="/bookings" element={<Bookings/>}/><Route path="/payments" element={<PaymentHistory/>}/><Route path="/saved" element={<Saved/>}/><Route path="/login" element={<Auth/>}/><Route path="/register" element={<Auth register/>}/><Route path="/profile" element={<Profile theme={theme} setTheme={setTheme}/>}/><Route path="/admin/*" element={<Admin/>}/><Route path="*" element={<Empty icon={<CircleHelp/>} title="This page missed its cue." text="Let's get you back to something worth showing up for." action={<Link className="button primary" to="/">Back to discovery <ArrowRight size={16}/></Link>}/>}/></Routes>}</></main>
 <footer><div className="container footer-main"><div><Link to="/" className="brand"><span className="brand-mark"><Ticket size={20}/></span>stagefront<span className="brand-period">.</span></Link><p>Life happens out there.<br/>Find your reason to show up.</p></div><div className="footer-links"><Link to="/feedback">Rate StageFront</Link><Link to="/events">Explore events</Link><Link to="/bookings">My tickets</Link><Link to="/saved">Saved events</Link><Link to="/admin">{DEMO_MODE?'Management demo':'Event management'} <ArrowUpRight size={12}/></Link></div><div><span className="footer-title">A better way to be there.</span><p>Discover. Reserve. Make memories.</p><button className="text-button" onClick={()=>setInfo('About StageFront')}>About StageFront <ArrowUpRight size={14}/></button></div></div><div className="container footer-bottom"><span>© 2026 StageFront Events. Made for the moments.</span><div><button onClick={()=>setInfo('Privacy')}>Privacy</button><button onClick={()=>setInfo('Terms & cancellations')}>Terms</button><span>IN <Globe2 size={13}/></span></div></div></footer>
 {cityOpen&&<Modal title="Choose your location" onClose={()=>setCityOpen(false)}><LocationEntry current={city} places={getCities()} onChoose={place=>{
   setCity(place);localStorage.setItem('sf-city',place);setCityOpen(false);
   if(['/events','/movies'].includes(location.pathname)){
     const filters=new URLSearchParams(location.search);filters.set('city',place);filters.delete('page');navigate({pathname:location.pathname,search:filters.toString()});
   }
   toast(`Exploring ${place}`);
 }}/></Modal>}
 {info&&<Modal title={info} onClose={()=>setInfo('')}><div className="prose">{info==='About StageFront'?<><p>{DEMO_MODE?'This visual demo stores fictional catalogue and booking data in this browser. It does not collect money or issue admission tickets.':'StageFront connects event discovery, temporary reservations and Razorpay checkout. The server checks capacity and confirms tickets after verified payment capture.'}</p><p>Events support numbered seats or capacity-limited zones with first-come seating and standing passes. Check the admission details before booking.</p><p>Sample events are clearly identified and do not represent real performances.</p></>:info==='Privacy'?<p>{DEMO_MODE?"This demo stores sample data in this browser. Clear this site's browser data to remove it.":'Account, booking and payment references are stored by StageFront services. Card details are handled by Razorpay. Your device coordinates remain in the page during opt-in distance tracking and are not sent to organizers.'}</p>:<><p>{DEMO_MODE?refundTerms:'Confirmed bookings may be cancelled until 24 hours before the event. Eligible captured payments are queued for refund; the payment history shows the provider-confirmed result.'}</p><p>Zone passes grant access to the selected zone and guest quantity. First-come seating does not reserve a numbered chair. Standing passes do not include seating.</p></>}</div></Modal>}
 {message&&<div role="status" className="toast"><CheckCircle2 size={19}/><span>{message}</span><button aria-label="Dismiss notification" onClick={()=>setMessage('')}><X size={16}/></button></div>}
 </>
}

function EventCard({event,index=0}:{event:EventRecord;index?:number}){
 const saved=getSaved().includes(event.id);const category=event.category;return <article className="event-card"><div className={`poster poster-${category.toLowerCase()}`} style={{backgroundColor:event.accent||'#393348'}}><Link to={`/events/${event.id}`} tabIndex={-1} aria-hidden="true"><img src={event.image} alt="" loading="lazy"/><div className="poster-shade"/><div className="poster-art"><span className="poster-kicker">STAGEFRONT PRESENTS</span><h3>{event.title}</h3><span className="poster-location">{event.city.toUpperCase()} · {dateLabel(event.date).toUpperCase()}</span></div></Link><span className="poster-badge">{eventFinished(event)?'FINISHED':eventInstant(event).getTime()<=Date.now()&&event.status!=='CANCELLED'?'IN PROGRESS':event.status==='CANCELLED'?'CANCELLED':event.status==='SOLD_OUT'?'SOLD OUT':!isMovie(event)?'ZONE PASSES':category.toUpperCase()}</span><button className={`save-btn ${saved?'saved':''}`} aria-label={`${saved?'Unsave':'Save'} ${event.title}`} onClick={async()=>{try{await toggleSaved(event.id);toast(saved?'Removed from saved events':'Added to your saved events')}catch(e){toast((e as Error).message)}}}><Heart size={16} fill={saved?'currentColor':'none'}/></button></div><Link to={`/events/${event.id}`} className="event-meta"><div className="event-date">{dateLabel(event.date,{weekday:'short',day:'numeric',month:'short'}).toUpperCase()} <span>• {event.time}</span></div><h3>{event.title}</h3><p>{event.venue}, {event.city}</p><div className="event-card-bottom"><span>{money(event.price)} <small>onwards</small></span><span className="category-label">{category}</span></div></Link></article>
}

function Home({city}:{city:string}){
 const [hero,setHero]=useState(0);const [category,setCategory]=useState('All events');const [when,setWhen]=useState('Anytime');const [now,setNow]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer)},[]);
 const active=events.filter(e=>e.status!=='DRAFT'&&e.status!=='CANCELLED'&&!eventFinished(e,now));const featured=[...active].sort((a,b)=>Number(b.city===city)-Number(a.city===city)||eventInstant(a).getTime()-eventInstant(b).getTime()).slice(0,3); const f=featured[hero%Math.max(featured.length,1)]||active[0];
 const local=active.filter(e=>e.city.trim().toLowerCase()===city.trim().toLowerCase());const source=local;const shown=source.filter(e=>category==='All events'||e.category===category).filter(e=>when!=='Under ₹1,000'||e.price<1000).filter(e=>when!=='This weekend'||[0,6].includes(new Date(e.date).getDay()));

 const alternativeSource=[...active.slice(4),...active.slice(0,4)].filter(e=>e.city.trim().toLowerCase()!==city.trim().toLowerCase());
 const alternatives=alternativeSource.filter(e=>category==='All events'||e.category===category).filter(e=>!when.includes('1,000')||e.price<1000).filter(e=>when!=='This weekend'||[0,6].includes(new Date(e.date).getDay()));
 const categoryCount=(name:string)=>{const count=(source:EventRecord[])=>source.filter(event=>name==='All events'||event.category===name).length;return count(local)||count(alternativeSource)};
 const displayed=shown.length?shown:alternatives;const upcoming=displayed.filter(e=>eventInstant(e).getTime()>now).sort(catalogueOrder);const running=displayed.filter(e=>eventInstant(e).getTime()<=now).sort(catalogueOrder);
 return <div className="container home"><section className="hero" aria-label="Featured event"><img key={f?.id} className="hero-img" src={f?.image||'https://images.unsplash.com/photo-1506157786151-b8491531f063?w=1800&q=85'} alt=""/><div className="hero-overlay"/><div className="hero-content"><span className="hero-tag"><span/> {f?.category || "Events"} / Featured</span><h2>{f?.title||"Discover live events"}</h2><p>{f?.venue} <span>•</span> {f?.city} <span>•</span> {f&&dateLabel(f.date,{day:'numeric',month:'long'})}</p><Link to={f?`/events/${f.id}`:'/events'} className="button hero-button">View performance <ArrowUpRight size={18}/></Link></div><div className="hero-bottom"><div className="hero-pagination">{featured.map((_,i)=><button key={i} className={i===hero?'active':''} aria-label={`Show featured event ${i+1}`} onClick={()=>setHero(i)}/>)}<span>{featured.length ? hero+1 : 0} / {featured.length}</span></div><div className="hero-arrows"><button aria-label="Previous featured event" onClick={()=>setHero((hero-1+Math.max(1,featured.length))%Math.max(1,featured.length))}><ChevronLeft size={19}/></button><button aria-label="Next featured event" onClick={()=>setHero((hero+1)%Math.max(1,featured.length))}><ChevronRight size={19}/></button></div></div></section>
 <section className="experience-switch"><Link to={`/events?city=${encodeURIComponent(city)}&status=ON_SALE`}><Music2/><span><b>Live events</b><small>Pick a zone · seated or standing</small></span><ArrowUpRight/></Link><Link to={`/movies?city=${encodeURIComponent(city)}`}><Film/><span><b>At the movies</b><small>Pick your screening · choose your seat</small></span><ArrowUpRight/></Link></section><section className="discovery"><div className="section-top"><div><h2>Browse by category</h2></div><Link to="/events" className="text-link">Explore all <ArrowUpRight size={16}/></Link></div><div className="category-tabs">{categories.map(({name,icon:Icon})=><button key={name} className={category===name?'active':''} onClick={()=>setCategory(name)}><Icon size={19}/>{name}<small>{categoryCount(name)}</small></button>)}</div></section>
 <section className="trending"><div className="section-top"><div><h2>{category==='All events'?`What's on in ${city}`:`${category}, front and centre`}<span className="title-dot">.</span></h2><p>Explore upcoming performances and ticket availability.</p></div><Link className="text-link" to={`/events?city=${encodeURIComponent(city)}${category!=='All events'?`&category=${category}`:''}`}>View all events <ArrowUpRight size={16}/></Link></div><div className="quick-filters">{['Anytime','This weekend','Under ₹1,000'].map(t=><button key={t} className={when===t?'active':''} onClick={()=>setWhen(t)}>{t==='Anytime'?<CalendarDays size={14}/>:t==='This weekend'?<Sparkles size={14}/>:null}{t}{when===t&&t!=='Anytime'&&<Check size={12}/>}</button>)}<Link to={`/events?city=${city}`}><SlidersHorizontal size={14}/> More filters</Link><span>{displayed.length} experiences to discover</span></div>{!shown.length&&displayed.length>0&&<p className="nearby-events-note" role="status">No events match in {city}. Explore matching events in other cities.</p>}{running.length>0&&<><h3>Happening now</h3><div className="event-grid">{running.map((e,i)=><EventCard key={e.id} event={e} index={i}/>)}</div></>}<h3>Upcoming events</h3><div className="event-grid">{upcoming.slice(0,4).map((e,i)=><EventCard key={e.id} event={e} index={i}/>)}</div>{!displayed.length&&<p className="nearby-events-note" role="status">No events match these filters. Try another category or date.</p>}</section>
 <section className="weekend-banner"><div><span className="eyebrow">CLOSE THE TABS. MAKE THE PLANS.</span><h2>Your weekend<br/>deserves a <em>plot twist.</em></h2><p>Trade the usual for something unforgettable.</p><Link className="button dark" to="/events?weekend=true">Find my weekend <ArrowUpRight size={17}/></Link></div><div className="weekend-graphic" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="ticket-graphic"><Sparkles size={31}/><span>ADMIT ONE</span><b>GOOD<br/>TIMES.</b><div className="barcode"/></div><span className="graphic-spark">✳</span></div></section>

 <section className="more-events"><div className="section-top"><div><span className="eyebrow">THE MEMORIES LIVE ON</span><h2>Finished in {city}</h2><p>Past experiences, saved for discovery. Booking is closed.</p></div><Link className="text-link" to={`/events?status=FINISHED&city=${encodeURIComponent(city)}`}>View archive <ArrowUpRight size={16}/></Link></div><div className="event-grid">{events.filter(e=>e.city===city&&e.status!=='DRAFT'&&e.status!=='CANCELLED'&&eventFinished(e)).slice(0,4).map(e=><EventCard key={e.id} event={e}/>)}</div>{!events.some(e=>e.city===city&&e.status!=='DRAFT'&&eventFinished(e))&&<p className="demo-callout">No finished events in {city} yet. Completed experiences will appear here.</p>}</section><section className="trust-strip"><div><ShieldCheck/><span><b>Your entry, clearly reserved</b><small>Clear holds. Confident booking.</small></span></div><div><Ticket/><span><b>All your plans, one place</b><small>Tickets ready when you are.</small></span></div><div><Heart/><span><b>Made for your kind of fun</b><small>Curated experiences, closer to you.</small></span></div></section></div>
}

export function EventList({city,movies = false}: {city: string; movies?: boolean}) {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const results = useRef<HTMLSpanElement>(null);
  const pageNavigation = useRef(false);
  const q = params.get('q') || '';
  const query = q.trim().toLowerCase();
  const cat = movies ? 'Movies' : params.get('category') || 'All events';
  const chosenCity = params.get('city') || localStorage.getItem('sf-city') || 'All cities';
  const price = params.get('price') || '';
  const minimum = params.get('minPrice') || '';
  const status = params.get('status') || 'all';
  const sort = params.get('sort') || 'recommended';
  const format = params.get('format') || '';
  const language = params.get('language') || '';
  const weekend = params.get('weekend') === 'true';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const update = (key: string, value: string) => {
    const next = pageSearch(params, 1);
    const defaults: Record<string, string> = { city: 'All cities', category: 'All events', price: 'all', status: 'all', sort: 'recommended' };
    if (key === 'city' && localStorage.getItem('sf-city') && (!value || value === 'All cities')) next.set('city','All cities');
    else if (!value || value === defaults[key]) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: key === 'q' });
  };
  const activeFilters = Object.entries({
    city: chosenCity !== 'All cities' && chosenCity,
    category: !movies && cat !== 'All events' && cat,
    status: ({ ON_SALE: 'Available to book', SOLD_OUT: 'Sold out', CANCELLED: 'Cancelled', FINISHED: 'Finished' } as Record<string,string>)[status],
    minPrice: minimum && `From ${money(Number(minimum))}`,
    price: price && price !== 'all' && `Up to ${money(Number(price))}`,
    from: from && `From ${from}`,
    to: to && `Until ${to}`,
    weekend: weekend && 'Weekends',
    format: movies && format,
    language: movies && language,
  }).filter(([, label]) => label);
  const hasFilters = Boolean(q || activeFilters.length);
  const resetFilters = () => {
    const next = new URLSearchParams();
    if (localStorage.getItem('sf-city')) next.set('city', 'All cities');
    if (sort !== 'recommended') next.set('sort', sort);
    setParams(next);
  };

  const filtered = events.filter(event => {
    if (event.status === 'DRAFT') return false;
    if (chosenCity !== 'All cities' && event.city.trim().toLowerCase() !== chosenCity.trim().toLowerCase()) return false;
    if (cat !== 'All events' && event.category !== cat) return false;
    if (movies && format && (event.movieFormat || (event.screen?.includes('3D') ? '3D' : '2D')) !== format) return false;
    if (movies && language && !event.language.split(',').some(item => item.trim().toLowerCase() === language.toLowerCase())) return false;
    if (query && !`${event.title} ${event.category} ${event.city} ${event.venue}`.toLowerCase().includes(query)) return false;
    if (minimum && event.price < Number(minimum)) return false;
    if (price && price !== 'all' && event.price > Number(price)) return false;
    if (status === 'ON_SALE' && !eventBookable(event)) return false;
    if (status !== 'all' && status !== 'ON_SALE' && eventLabel(event).replaceAll(' ', '_') !== status) return false;
    const date = event.date.slice(0, 10);
    if (weekend && ![0, 6].includes(new Date(date).getUTCDay())) return false;
    return (!from || date >= from) && (!to || date <= to);
  }).sort((a, b) => {
    if (sort === 'date') return eventInstant(a).getTime() - eventInstant(b).getTime();
    if (sort === 'price-low') return a.price - b.price;
    if (sort === 'price-high') return b.price - a.price;
    if (sort === 'hyped') return (b.popularity || 0) - (a.popularity || 0) || Number(eventBookable(b)) - Number(eventBookable(a));
    const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
    const aToday=a.date.slice(0,10)===today&&!eventFinished(a),bToday=b.date.slice(0,10)===today&&!eventFinished(b);
    if(aToday!==bToday)return aToday?-1:1;
    if(aToday&&bToday)return createdTime(b)-createdTime(a);
    return Number(eventBookable(b))-Number(eventBookable(a));
  });
  const resultsList = movies ? filtered.filter((event, index) => filtered.findIndex(other => other.title.trim().toLowerCase() === event.title.trim().toLowerCase()) === index) : filtered;
  const {page, pages, offset} = cataloguePage(params, resultsList.length);
  const visible = resultsList.slice(offset, offset + CATALOGUE_PAGE_SIZE);

  useEffect(() => {
    if (params.has('page') && (page === 1 || params.get('page') !== String(page))) {
      setParams(pageSearch(params, page), { replace: true });
    }
  }, [params, page, setParams]);
  useEffect(() => {
    if (!pageNavigation.current) return;
    pageNavigation.current = false;
    const frame = requestAnimationFrame(() => {
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [page]);

  const filters = <div className="filter-stack catalogue-filters">
    <label>City<select value={chosenCity} onChange={e => update('city', e.target.value)}><option>All cities</option>{[...new Set([...getCities(),city,chosenCity])].filter(c=>c!=='All cities').map(c => <option key={c}>{c}</option>)}</select></label>
    {!movies && <label>Category<select value={cat} onChange={e => update('category', e.target.value)}>{categories.map(c => <option key={c.name}>{c.name}</option>)}</select></label>}
    {movies && <><label>Format<select value={format} onChange={e => update('format', e.target.value)}><option value="">All formats</option><option value="2D">2D</option><option value="3D">3D</option></select></label><label>Language<select value={language} onChange={e => update('language', e.target.value)}><option value="">All languages</option>{[...new Set(events.filter(isMovie).flatMap(event => event.language.split(',').map(item => item.trim())).filter(Boolean))].sort().map(item => <option key={item}>{item}</option>)}</select></label></>}
    <label>Minimum ticket price (INR)<input type="number" min="0" value={minimum} placeholder="Any minimum" onChange={e => update('minPrice', e.target.value)}/></label>
    <label>Maximum ticket price (INR)<input type="number" min="0" value={price === 'all' ? '' : price} placeholder="Any maximum" onChange={e => update('price', e.target.value)}/></label>
    {minimum && price && Number(minimum) > Number(price) && <p role="alert">Minimum price must be at most the maximum price.</p>}
    <label>Availability<select value={status} onChange={e => update('status', e.target.value)}><option value="all">All events</option><option value="ON_SALE">Available to book</option><option value="SOLD_OUT">Sold out</option><option value="FINISHED">Finished</option><option value="CANCELLED">Cancelled</option></select></label>
    <label>From date<input type="date" max={to || undefined} value={from} onChange={e => update('from', e.target.value)}/></label>
    <label>To date<input type="date" min={from || undefined} value={to} onChange={e => update('to', e.target.value)}/></label>
    <label className="checkbox-label"><input type="checkbox" checked={weekend} onChange={e => update('weekend', e.target.checked ? 'true' : '')}/> Weekends only</label>
  </div>;
  const noun = movies ? 'movie' : 'experience';
  const countLabel = `${resultsList.length} ${noun}${resultsList.length === 1 ? '' : 's'}`;
  return <div className="container page-pad catalogue">
    <div className="page-heading">
      <h1>{movies ? 'Movie screenings' : status === 'FINISHED' ? 'Finished events' : 'Explore events'}</h1>
      <p>{movies ? 'Find a screening and reserve your seats.' : status === 'FINISHED' ? 'Browse past shows, venues and lineups.' : 'Find concerts, screenings and experiences by city, date or budget.'}</p>
    </div>
    <div className="listing-layout">
      <aside className="filter-panel" aria-label="Catalogue filters"><div className="filter-heading"><h2>Filters</h2><SlidersHorizontal size={18}/></div>{filters}</aside>
      <section aria-label="Catalogue results">
        <div className="listing-toolbar">
          <div className="listing-search"><Search size={18}/><input aria-label="Search catalogue" type="search" value={q} onChange={e => update('q', e.target.value)} placeholder="Search titles, venues or cities"/>{q && <button aria-label="Clear search" onClick={() => update('q', '')}><X size={16}/></button>}</div>
          <button className="button secondary mobile-filters" aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}><SlidersHorizontal size={16}/> Filters{activeFilters.length ? ` (${activeFilters.length})` : ''}</button>
          <select aria-label="Sort events" value={sort} onChange={e => update('sort', e.target.value)}><option value="recommended">Recommended</option>{movies && <option value="hyped">Most hyped</option>}<option value="date">Soonest first</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
        </div>
        <div className="results-meta">
          <span ref={results} tabIndex={-1} role="status" aria-atomic="true">{pages > 1 && `${offset + 1}–${offset + visible.length} of `}{countLabel}{chosenCity !== 'All cities' && ` in ${chosenCity}`}</span>
          {hasFilters && <button className="text-button" onClick={resetFilters}>Clear filters</button>}
        </div>
        {activeFilters.length > 0 && <div className="active-filters">{activeFilters.map(([key, label]) => <button key={key} aria-label={`Remove ${label} filter`} onClick={() => update(key, '')}>{label}<X size={14}/></button>)}</div>}
        {visible.length ? <div className="event-grid listing-grid">{visible.map(event => <EventCard key={event.id} event={event}/>)}</div>
          : <Empty icon={<Search/>} title={`No ${movies ? 'screenings' : 'events'} found`} text={hasFilters ? 'Try another city or a wider date range.' : 'New listings will appear here when available.'}
              action={hasFilters ? <button className="button primary" onClick={resetFilters}>Clear filters and search</button> : <Link to={movies ? '/events' : '/'} className="button primary">{movies ? 'Explore all events' : 'Back to discovery'}</Link>}/>}
        <CataloguePagination page={page} pages={pages} params={params} onPageChange={() => {pageNavigation.current = true}}/>
      </section>
    </div>
    {filtersOpen && <Modal title="Filters" onClose={() => setFiltersOpen(false)}>{filters}<button className="button primary full catalogue-apply" onClick={() => setFiltersOpen(false)}>Show {countLabel}</button></Modal>}
  </div>;
}

function EventDetails(){
 const {id}=useParams();const e=events.find(x=>x.id===id&&x.status!=='DRAFT');const navigate=useNavigate();if(!e)return <NotFound/>;const saved=getSaved().includes(e.id);const book=()=>navigate(getUser()?reservationPath(e):`/login?returnTo=${encodeURIComponent(reservationPath(e))}`);const isOpen=eventBookable(e);
 return <div className="container page-pad"><div className="breadcrumbs"><Link to="/">Discover</Link><ChevronRight size={12}/><Link to={`/events?category=${e.category}`}>{e.category}</Link><ChevronRight size={12}/><span>{e.title}</span></div><div className="detail-hero" style={{backgroundColor:e.accent}}><img src={e.image} alt={`${e.category} event atmosphere`}/><div/><span className="detail-image-category">{e.category.toUpperCase()} / {e.city.toUpperCase()}</span><h1>{e.title}<small>{e.subtitle||'An evening to remember.'}</small></h1><button className={`save-btn ${saved?'saved':''}`} aria-label={saved?'Unsave event':'Save event'} onClick={async()=>{try{await toggleSaved(e.id);toast(saved?'Event removed':'Event saved')}catch(e){toast((e as Error).message)}}}><Heart size={19} fill={saved?'currentColor':'none'}/></button></div>{isMovie(e)&&<section className="screenings surface form-section"><h2>Cinemas and showtimes</h2>{[...new Set(events.filter(show=>show.title===e.title&&show.city===e.city&&eventBookable(show)).map(show=>show.venue))].map(venue=><div key={venue}><h3>{venue}</h3><div className="screening-times">{events.filter(show=>show.title===e.title&&show.city===e.city&&show.venue===venue&&eventBookable(show)).sort((a,b)=>eventInstant(a).getTime()-eventInstant(b).getTime()).map(show=><Link className="button secondary" key={show.id} to={getUser()?reservationPath(show):`/login?returnTo=${encodeURIComponent(reservationPath(show))}`}>{show.subtitle && ['First show','Second show','Premiere'].includes(show.subtitle) ? show.subtitle : 'Show'} ? {dateLabel(show.date)} ? {show.time} ? {show.screen || show.venue}</Link>)}</div></div>)}{!events.some(show=>show.title===e.title&&show.city===e.city&&eventBookable(show))&&<p>No screenings currently on sale.</p>}</section>}<div className="detail-layout"><section><div className="detail-heading"><span className="eyebrow purple">{e.category} · {e.city}</span><h2>About this performance</h2><p>{e.subtitle||'Make room for a moment that stays with you.'}</p></div><div className="facts-grid"><div><CalendarDays/><span><b>{dateLabel(e.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</b><small>{e.time} onwards</small></span></div><div><MapPin/><span><b>{e.venue}</b><small>{e.city}</small></span></div><div><Clock3/><span><b>{e.duration}</b><small>{isMovie(e)?e.screen || 'Cinema · 2D':'Entry opens 45 minutes early'}</small></span></div><div><Globe2/><span><b>{e.language}</b><small>{e.age} · {!isMovie(e)?'Zone passes':'Numbered cinema seats'}</small></span></div></div><div className="detail-copy"><h2>A little about the experience</h2><p>{e.description}</p><p>{isMovie(e)?'Your ticket reserves the numbered cinema seats you choose. The screen is shown at the top of the seating plan.':'Choose the ticket category that suits you. Seated categories offer first-come seating within their zone; standing passes do not include a chair.'}</p>{e.admissionMode==='ZONE_PASSES'&&<><h2>Ticket categories</h2><div className="detail-zone-list">{e.zones?.map(zone=><div className="surface" key={zone.id}><span><b>{zone.name}</b><small>{admissionDescription(zone.admissionType)}</small></span><strong>{money(zone.price)}<small> / person</small></strong></div>)}</div><p>Seated passes reserve entry to a seated section, not a particular chair. Seating is first come, first served within that section. Standing passes are standing-only.</p></>}<h2>The evening, at a glance</h2><div className="schedule"><div><span>01</span><p><b>Doors open</b><small>Arrive 45 minutes before the event. Have your ticket ready.</small></p></div><div><span>02</span><p><b>Find your front-row feeling</b><small>{!isMovie(e)?'Enter your ticketed zone. Seating, where offered, is first come, first served; standing passes do not include a chair.':'Our crew will help you locate your section and numbered seat.'}</small></p></div><div><span>03</span><p><b>Be here, fully</b><small>The experience begins at {e.time}. Make a memory.</small></p></div></div><h2>Good to know</h2><ul><li>Entry is restricted to {e.age}. Carry a valid photo ID.</li><li>{!isMovie(e)?'Your pass grants entry to the named zone. No numbered seat is reserved. Contact the venue for accessibility arrangements.':'Accessible seats are marked on the seat map. Contact the venue for entry assistance.'}</li><li>Outside food, professional recording equipment and re-entry are not permitted.</li><li>Ticket prices, fees and taxes are shown before confirmation.</li></ul><h2>The venue</h2><VenueLocation event={e}/><h2>Cancellation policy</h2><p>{DEMO_MODE?refundTerms:'Confirmed bookings may be cancelled until 24 hours before the event begins. Eligible captured payments are queued for refund; check Payment history for completion. Review the final summary before confirming.'}</p></div></section><aside className="detail-book-panel"><span className={`availability-badge ${!isOpen?'unavailable':''}`}><span/>{isOpen?'Tickets available':eventLabel(e)}</span><p className="muted">Your next great night starts at</p><div className="big-price">{money(e.price)}<small> / person</small></div><p className="fineprint">Final fees shown at checkout.</p><button className="button primary full" disabled={!isOpen} onClick={book}>{isOpen?(!isMovie(e)?'Choose your passes':'Choose cinema seats'):'Booking unavailable'}<ArrowRight size={17}/></button><div className="safe-note"><ShieldCheck size={16}/> A clear hold before you confirm</div><div className="booking-panel-bottom"><Clock3 size={17}/><p><b>A little time to make it yours.</b><small>Tickets are held for up to 10 minutes. Your checkout shows the remaining time.</small></p></div><span className="demo-notice">{DEMO_MODE?'Fictional event · Demo reservations':'Reservations verified by the server'}</span></aside></div><EventReviews eventId={e.id}/><div className="mobile-book-bar"><span><b>{money(e.price)}</b><small> onwards</small></span><button className="button primary" disabled={!isOpen} onClick={book}>{!isMovie(e)?'Choose passes':'Cinema seats'} <ArrowRight size={17}/></button></div></div>
}


function createdTime(event:EventRecord){return event.createdAt || Number(event.id.match(/^event-(\d+)$/)?.[1] || 0)}
function catalogueOrder(a:EventRecord,b:EventRecord){
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
 const aToday=a.date.slice(0,10)===today, bToday=b.date.slice(0,10)===today;
 if(aToday!==bToday)return aToday?-1:1;
 if(aToday&&bToday)return createdTime(b)-createdTime(a)||eventInstant(a).getTime()-eventInstant(b).getTime();
 return eventInstant(a).getTime()-eventInstant(b).getTime()||createdTime(b)-createdTime(a);
}
function UpcomingEvents(){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer)},[]);
 const upcoming=events.filter(event=>event.status!=='DRAFT'&&event.status!=='CANCELLED'&&!eventFinished(event,now)).sort(catalogueOrder);
 return <div className="container page-pad"><div className="page-heading"><h1>Upcoming events</h1><p>Discover published events and movies across all cities, ordered by date.</p></div><div className="event-grid">{upcoming.map(event=><EventCard key={event.id} event={event}/>)}</div>{!upcoming.length&&<p>No upcoming events yet.</p>}</div>;
}

function FinishedEvents({city}:{city:string}) {
 const finished = events.filter(event => event.status !== "DRAFT" && event.status !== "CANCELLED" && eventFinished(event));
 const local = finished.filter(event => event.city === city);
 return <div className="container page-pad"><div className="page-heading"><h1>Finished events</h1><p>Explore past events and performances.</p></div><h2>Finished in {city}</h2><div className="event-grid">{local.map(event => <EventCard key={event.id} event={event}/>)}</div>{!local.length && <p>No finished events in {city} yet.</p>}<h2 className="finished-heading">All finished events</h2><div className="event-grid">{finished.filter(event => event.city !== city).map(event => <EventCard key={event.id} event={event}/>)}</div></div>;
}

function SeatSelection(){
 const {id}=useParams();const e=events.find(x=>x.id===id);const navigate=useNavigate();const [selected,setSelected]=useState<string[]>(()=>getHold(id)?.seatIds||[]);const [tier,setTier]=useState('All sections');const [view,setView]=useState<'map'|'list'>('map');const [zoom,setZoom]=useState(1);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [now,setNow]=useState(Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[]);
 useEffect(()=>{setSelected(getHold(id)?.seatIds||[]);setTier('All sections');setError('')},[id]);
 useEffect(()=>id&&e&&isMovie(e)?watchSeats(id):undefined,[id,e?.admissionMode]);
 useEffect(()=>{if(!e||!isMovie(e))return;const stops=events.filter(show=>show.id!==id&&isMovie(show)&&show.title===e.title&&show.city===e.city&&eventBookable(show)).map(show=>watchSeats(show.id));return()=>stops.forEach(stop=>stop())},[id,e?.title,e?.city]);
 if(!e)return <NotFound/>; if(!getUser())return <AuthRequired returnTo={reservationPath(e)}/>;if(!isMovie(e))return <div className="container page-pad"><div className="booking-stepper"><span className="done"><Check size={13}/> Event</span><i/><span className="active">2 <b>Choose passes</b></span><i/><span>3 <b>Checkout</b></span><i/><span>4 <b>You’re in</b></span></div><div className="section-top seat-page-title"><div><span className="eyebrow purple">A PLACE IN YOUR KIND OF CROWD</span><h1>Your zone. Your evening.</h1><p>{e.title} · {dateLabel(e.date)} · {e.venue}</p></div><Link className="text-link" to={`/events/${e.id}`}>Event details <ArrowUpRight size={15}/></Link></div>{eventBookable(e)?<ZonePassSelector key={e.id} event={e} onHeld={hold=>navigate(`/checkout/${hold.id}`)} onMessage={toast}/>:<Empty icon={<Ticket/>} title="Reservations are closed." text="This event is currently unavailable to book." action={<Link to="/events" className="button primary">Explore other events</Link>}/>}</div>;const seats=getSeats(e.id);const existing=getHold(e.id);const picked=seats.filter(s=>selected.includes(s.id)); const total=picked.reduce((sum,s)=>sum+s.price,0); const rows=Array.from(new Set(seats.map(s=>s.row))); const screenings=events.filter(show=>isMovie(show)&&show.title===e.title&&show.city===e.city&&eventBookable(show)).sort((a,b)=>eventInstant(a).getTime()-eventInstant(b).getTime());
 const select=async(seat:typeof seats[number])=>{
  if(busy||!['available','mine'].includes(seat.status))return;
  const next=selected.includes(seat.id)?selected.filter(id=>id!==seat.id):[...selected,seat.id];
  if(next.length>6){toast('Choose up to six seats');return}
  setError('');setBusy(true);
  try{
   if(next.length)await createHold(e.id,next);
   else if(existing)await releaseHold(existing.id);
   setSelected(next);
  }catch(err){setError((err as Error).message);setSelected(getHold(e.id)?.seatIds||[])}
  finally{setBusy(false)}
 };
 const proceed=async()=>{setError('');setBusy(true);try{const hold=existing&&existing.seatIds.length===selected.length&&existing.seatIds.every(s=>selected.includes(s))?existing:await createHold(e.id,selected);navigate(`/checkout/${hold.id}`)}catch(err){setError((err as Error).message);setSelected(current=>current.filter(s=>{const seat=getSeats(e.id).find(x=>x.id===s);return seat&&['available','mine'].includes(seat.status)}))}finally{setBusy(false)}};
 return <div className="container page-pad"><div className="booking-stepper"><span className="done"><Check size={13}/> Event</span><i/><span className="active">2 <b>Select seats</b></span><i/><span>3 <b>Checkout</b></span><i/><span>4 <b>You’re in</b></span></div><div className="section-top seat-page-title"><div><h1>Choose your seats</h1><p>{e.title} · {dateLabel(e.date)} · {e.venue}</p></div><Link className="text-link" to={`/events/${e.id}`}>Event details <ArrowUpRight size={15}/></Link></div>{screenings.length>0&&<section className="showtime-switcher" aria-label="Change showtime"><h2>Choose another showtime</h2><div>{screenings.map(show=><Link key={show.id} className={"showtime-option "+(show.id===e.id?"active":"")} aria-current={show.id===e.id?"true":undefined} to={reservationPath(show)}><b>{show.subtitle&&["First show","Second show","Premiere"].includes(show.subtitle)?show.subtitle:"Show"}</b><span>{dateLabel(show.date)} ? {show.time}</span><small>{show.screen||show.venue}</small><small>{getSeats(show.id).length ? getSeats(show.id).filter(seat=>seat.status==="available"||seat.status==="mine").length+" seats available" : "Checking availability"}</small></Link>)}</div></section>}{!eventBookable(e)?<Empty icon={<Armchair/>} title="Reservations are closed." text="This event is currently unavailable to book." action={<Link to="/events" className="button primary">Explore other events</Link>}/>:<div className="seat-layout"><section className="seat-map-panel"><div className="seat-toolbar"><select aria-label="Filter seat section" value={tier} onChange={ev=>setTier(ev.target.value)}><option>All sections</option><option>Classic</option><option>Prime</option><option>Recliner</option></select><div className="segmented"><button className={view==='map'?'active':''} onClick={()=>setView('map')} aria-label="Seat map view"><LayoutGrid size={17}/></button><button className={view==='list'?'active':''} onClick={()=>setView('list')} aria-label="Accessible seat list"><List size={17}/></button></div></div><div className="seat-demo-status"><span className="live-dot"/>{DEMO_MODE?'Demo availability':getAvailabilityStatus(e.id).state}<span>{DEMO_MODE?'Updates across this browser':getAvailabilityStatus(e.id).updatedAt?`Updated ${new Date(getAvailabilityStatus(e.id).updatedAt).toLocaleTimeString()}`:'Waiting for inventory'}</span></div>{view==='map'?<><div className="seat-map-scroll"><div className="seat-map" style={{transform:`scale(${zoom})`,transformOrigin:'top center',marginBottom:zoom>1?`${(zoom-1)*450}px`:0}}><div className="stage"><span>SCREEN THIS WAY</span><small>{e.screen || 'Cinema · 2D'}</small></div>{rows.map((row,i)=>{const rowSeats=seats.filter(s=>s.row===row);if(tier!=='All sections'&&rowSeats[0]?.tier!==tier)return null;return <div key={row}>{i===0||rowSeats[0]?.tier!==seats.filter(s=>s.row===rows[i-1])[0]?.tier?<div className="tier-name">{rowSeats[0]?.tier} <span>{money(rowSeats[0]?.price||0)}</span></div>:null}<div className="seat-row"><span className="row-label">{row}</span>{rowSeats.map((s,j)=><button key={s.id} className={`seat ${s.status} ${selected.includes(s.id)?'selected':''} ${j===Math.floor(rowSeats.length/2)-1?'aisle':''}`} aria-label={`${s.row}${s.number}, ${s.tier}, ${money(s.price)}, ${s.accessible?'accessible, ':''}${selected.includes(s.id)?'selected':s.status}`} aria-pressed={selected.includes(s.id)} disabled={busy||s.status==='sold'||s.status==='held'} onClick={()=>select(s)} title={`${s.row}${s.number} · ${money(s.price)}`}>{s.accessible?<Accessibility size={12}/>:s.status==='sold'?<X size={10}/>:selected.includes(s.id)?<Check size={13}/>:s.number}</button>)}<span className="row-label">{row}</span></div></div>})}</div></div><div className="map-controls"><span>Tap an available seat to select</span><div><button aria-label="Zoom out" onClick={()=>setZoom(Math.max(.8,zoom-.1))}><Minus size={16}/></button><span>{Math.round(zoom*100)}%</span><button aria-label="Zoom in" onClick={()=>setZoom(Math.min(1.5,zoom+.1))}><Plus size={16}/></button></div></div></>:<div className="seat-list">{seats.filter(s=>tier==='All sections'||s.tier===tier).map(s=><button key={s.id} disabled={busy||s.status==='sold'||s.status==='held'} className={selected.includes(s.id)?'selected':''} onClick={()=>select(s)}><span><b>{s.row}{s.number}</b> {s.tier} {s.accessible&&<Accessibility size={15}/>}</span><span>{money(s.price)} · {selected.includes(s.id)?'Selected':s.status}</span></button>)}</div>}<div className="seat-legend"><span><i className="available"/>Available</span><span><i className="selected"/>Selected</span><span><i className="mine"/>Your hold</span><span><i className="held"/>Held</span><span><i className="sold"/>Sold</span><span><Accessibility size={14}/>Accessible</span></div></section><aside className="selection-panel"><div className="panel-title"><Armchair size={20}/><h3>Your selection</h3><span>{selected.length}/6</span></div>{picked.length?<div className="selected-seats">{picked.map(s=><div key={s.id}><span><b>{s.row}{s.number}</b><small>{s.tier}</small></span><span>{money(s.price)}<button aria-label={`Remove seat ${s.row}${s.number}`} disabled={busy} onClick={()=>select(s)}><X size={14}/></button></span></div>)}</div>:<div className="no-seats"><Armchair size={39}/><h3>No seats selected</h3><p>Select up to 6 seats on the map to get started.</p></div>}{existing&&<div className="hold-info"><Clock3 size={15}/>Held for {Math.floor(Math.max(0,existing.expiresAt-now)/60000)}:{String(Math.floor(Math.max(0,existing.expiresAt-now)/1000)%60).padStart(2,'0')}</div>}<div className="selection-total"><span>Ticket subtotal</span><b>{money(total)}</b></div><p className="fineprint">Fees and taxes calculated at checkout.</p>{error&&<div role="alert" className="error-box"><CircleAlert size={16}/>{error}</div>}<button className="button primary full" disabled={!picked.length||busy} onClick={proceed}>{busy?'Holding your seats…':'Continue to checkout'}<ArrowRight size={17}/></button><p className="safe-note"><LockKeyhole size={13}/> Selection becomes a reservation after hold acceptance.</p><div className="demo-callout">{DEMO_MODE?'Demo reservations are stored on this device.':'Seat reservations are checked by the server. Availability may change until a hold is accepted.'}</div></aside></div>}</div>
}

function Checkout() {
 const {id} = useParams();
 const navigate = useNavigate();
 const user = getUser();
 const hold = getHoldById(id || '');
 const event = events.find(item => item.id === hold?.eventId);
 const [now, setNow] = useState(Date.now);
 const [busy, setBusy] = useState(false);
 const submitting = useRef(false);
 const [error, setError] = useState('');
 const [name, setName] = useState(user?.name || '');
 const [email, setEmail] = useState(user?.email || '');
 const [agreed, setAgreed] = useState(false);
 const [paymentReady, setPaymentReady] = useState(DEMO_MODE);
 const [paymentMode, setPaymentMode] = useState('test');
 const [demoDetails, setDemoDetails] = useState(blankDemoPaymentDetails);
 const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');

 useEffect(() => {
  if (DEMO_MODE) return;
  let current = true;
  apiRequest<{enabled:boolean;mode:string}>('/payments/config')
   .then(config => { if (current) {setPaymentReady(config.enabled); setPaymentMode(config.mode)} })
   .catch(err => { if (current) setError((err as Error).message) });
  return () => { current = false };
 }, []);
 useEffect(() => {
  const timer = setInterval(() => setNow(Date.now()), 1000);
  return () => clearInterval(timer);
 }, []);

 if (!user) return <AuthRequired returnTo={`/checkout/${id}`}/>;
 const remaining = Math.max(0, Math.ceil(((hold?.expiresAt || 0) - now) / 1000));
 if (!hold || !event || !remaining) {
  if (busy) return <div className="container empty-state" role="status"><h2>Checking your payment…</h2></div>;
  const confirmed = DEMO_MODE && getBookings().find(booking => booking.holdId === id);
  if (confirmed) return <Navigate to={`/booking/${confirmed.id}`} replace/>;
  return <Empty icon={<Clock3/>} title="Your reservation has expired" text="Choose your tickets again to start a new reservation." action={<Link className="button primary" to={event ? reservationPath(event) : '/events'}>Choose tickets</Link>}/>;
 }
 const isPass = hold.admissionMode === 'ZONE_PASSES';
 const seats = isPass ? [] : getSeats(event.id).filter(seat => hold.seatIds.includes(seat.id));
 const quantity = getBookingQuantity(hold);
 const subtotal = hold.subtotal ?? getHoldSubtotal(hold);
 const fee = hold.fee ?? Math.round(subtotal * .05);
 const tax = hold.tax ?? Math.round(fee * .18);
 const total = hold.total ?? subtotal + fee + tax;
 if (!isPass && hold.subtotal === undefined && seats.length !== hold.seatIds.length) {
  return <div className="container empty-state" role="status"><h2>Loading your reserved seats…</h2></div>;
 }

 async function confirm(ev: FormEvent) {
  ev.preventDefault();
  if (!hold || !agreed || submitting.current) return;
  if (name.trim().length < 2) {setError('Enter a name with at least two characters.'); return}
  submitting.current = true;
  setBusy(true);
  setError('');
  const contact = {name: name.trim(), email: email.trim()};
  try {
   const booking = DEMO_MODE
    ? await confirmDemoPayment(hold.id, contact, paymentMethod, demoDetails)
    : await payWithRazorpay(hold.id, contact, paymentMethod);
   if (DEMO_MODE) {
    try {
     if (!event) throw new Error('Event details are unavailable for the confirmation email.');
     await sendDemoBookingConfirmation(booking, event);
     toast(`Demo confirmation email sent to ${booking.contactEmail}.`);
    } catch (error) {
     toast(`Demo booking confirmed, but the email could not be sent: ${(error as Error).message}`);
    }
   }
   navigate(`/booking/${booking.id}?success=true`, {replace:true});
  } catch (err) {
   setError((err as Error).message);
  } finally {
   submitting.current = false;
   setBusy(false);
  }
 }
 const buttonText = DEMO_MODE ? 'Confirm demo booking' : paymentReady ? paymentButtonLabel(paymentMethod) : 'Payments unavailable';
 return <div className="container page-pad checkout">
  <div className="booking-stepper" aria-label="Booking progress">
   <span className="done"><Check size={14}/> Event</span><i/>
   <span className="done"><Check size={14}/> {isPass ? 'Passes' : 'Seats'}</span><i/>
   <span className="active" aria-current="step">3 <b>Checkout</b></span><i/><span>4 <b>Ticket</b></span>
  </div>
  <div className="page-heading"><h1>Checkout</h1><p>Review your tickets and choose how to pay.</p></div>
  <div className={`countdown ${remaining < 90 ? 'urgent' : ''}`}><Clock3 size={20}/><span>Tickets held for <b role="timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</b></span></div>
  <form className="checkout-layout" onSubmit={confirm} aria-busy={busy}>
   <section>
    <div className="surface checkout-event">
     <img src={event.image} alt=""/><div><span className="eyebrow purple">{event.category}</span><h2>{event.title}</h2>
      <p><CalendarDays size={15}/>{dateLabel(event.date,{weekday:'short',day:'numeric',month:'long'})} · {event.time}</p>
      <p><MapPin size={15}/>{event.venue}, {event.city}</p>
      <div className="seat-chips">{isPass ? hold.zoneItems?.map(item => <span key={item.zoneId}>{item.zoneName} × {item.quantity} · {admissionDescription(item.admissionType)}</span>) : hold.seatIds.map(id => {
       const seat = seats.find(item => item.id === id);
       return <span key={id}>{seat ? `${seat.tier} · ${seat.row}${seat.number}` : `Seat ${id}`}</span>;
      })}</div>
     </div>
    </div>
    <div className="surface form-section"><h2>Attendee details</h2>
     <div className="form-grid">
      <label>Full name<input value={name} onChange={ev=>setName(ev.target.value)} required minLength={2} maxLength={80} disabled={busy} autoComplete="name"/></label>
      <label>Email address<input type="email" value={email} onChange={ev=>setEmail(ev.target.value)} required disabled={busy} autoComplete="email"/><small className="fineprint">Use an inbox you can access for the demo confirmation. No payment is charged.</small></label>
     </div>
    </div>
    <div className="surface form-section"><h2>Payment method</h2>
     <PaymentMethodSelector value={paymentMethod} onChange={method=>{setPaymentMethod(method); setError('')}} disabled={busy} providerReady={paymentReady} demo={DEMO_MODE} demoDetails={demoDetails} onDemoDetailsChange={details=>{setDemoDetails(details); setError('')}}/>
     {!DEMO_MODE && paymentReady && paymentMode==='test' && <p className="demo-callout">Razorpay test mode. Use test payment details in the provider window.</p>}
    </div>
   </section>
   <aside className="surface order-summary"><h2>Order summary</h2>
    <div className="summary-lines">
     <div><span>{quantity} {quantity === 1 ? 'ticket' : 'tickets'}</span><b>{money(subtotal)}</b></div>
     <div><span>Booking fee (5%)</span><span>{money(fee)}</span></div>
     <div><span>Tax (18% of fee)</span><span>{money(tax)}</span></div>
    </div>
    <div className="summary-total"><span>Total</span><b>{money(total)}</b></div>
    <details className="checkout-terms"><summary>Booking and cancellation terms</summary><p>{DEMO_MODE ? refundTerms : 'You can cancel until 24 hours before the event.'} {DEMO_MODE ? 'Demo tickets are for practice. No money is charged.' : 'Eligible refunds appear in your payment history.'}</p></details>
    <label className="checkbox-label terms-checkbox"><input type="checkbox" checked={agreed} onChange={ev=>setAgreed(ev.target.checked)} required disabled={busy}/><span>I agree to the booking terms.</span></label>
    {error && <div className="error-box" role="alert">{error}</div>}
    <button className="button primary full" disabled={busy || !paymentReady} type="submit">{busy ? 'Confirming payment…' : `${buttonText} · ${money(total)}`}</button>
    <div className="safe-note"><ShieldCheck size={15}/>{DEMO_MODE ? 'Demo checkout · No money charged' : paymentMode==='test' ? 'Razorpay test checkout' : 'Payment handled by Razorpay'}</div>
    <button className="text-button full" type="button" disabled={busy} onClick={async()=>{
     try {await releaseHold(hold.id); navigate(reservationPath(event)); toast('Your reservation was released')}
     catch (err) {setError((err as Error).message)}
    }}>Release reservation and choose again</button>
   </aside>
  </form>
 </div>;
}

function BookingDetails(){
 const {id}=useParams();const [params]=useSearchParams();const booking=getBookings().find(b=>b.id===id);const e=events.find(x=>x.id===booking?.eventId);const [qr,setQr]=useState('');const [cancelOpen,setCancelOpen]=useState(false);const [cancelling,setCancelling]=useState(false);const [celebrate,setCelebrate]=useState(()=>Boolean(params.get('success')));const navigate=useNavigate();
 useEffect(()=>{if(!celebrate)return;const timer=setTimeout(()=>setCelebrate(false),3000);return()=>clearTimeout(timer)},[celebrate]);
 useEffect(()=>{if(booking)import('qrcode').then(QRCode=>QRCode.toDataURL(`${DEMO_MODE?'STAGEFRONT-DEMO':'STAGEFRONT'}:${booking.ticketCode}`,{width:220,margin:1,color:{dark:'#262330',light:'#ffffff'}})).then(setQr)},[booking?.ticketCode]);
 if(!getUser())return <AuthRequired returnTo={`/booking/${id}`}/>;if(!booking||!e)return <NotFound/>;const cancelled=booking.status==='CANCELLED';return <div className="container page-pad ticket-page">{celebrate&&!cancelled&&<div className="celebration" aria-hidden="true">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37)%100)+"%",animationDelay:((i%8)*.1)+"s",background:["#f9c846","#e9518b","#8259d8","#36b9b1"][i%4]}}/>)}</div>}{params.get('success')&&!cancelled&&<div className="confirmation-title"><span className="success-circle"><Check size={27}/></span><span className="eyebrow purple">THE PLAN IS OFFICIAL</span><h1>You’re in. Be there for it<span className="title-dot">.</span></h1><p>{DEMO_MODE?'Demo payment successful. No money charged. Your demo ticket is ready.':'One less maybe. One more memory to look forward to.'}</p></div>}{!isMovie(e)&&booking.admissionMode!=='ZONE_PASSES'&&<p className="demo-callout">Legacy reservation: these numbered seats were booked before this demo switched live events to zone passes. Your original booking details are preserved.</p>}<div className="ticket-layout"><section className={`digital-ticket ${cancelled?'cancelled-ticket':''}`}><div className="ticket-art"><img src={e.image} alt=""/><div/><span>STAGEFRONT / DIGITAL TICKET</span><h2>{e.title}</h2></div><div className="ticket-body"><div className="ticket-status"><span className={`status-chip ${cancelled?'red':'green'}`}>{cancelled?'CANCELLED':'CONFIRMED'}</span><span>{DEMO_MODE?'DEMO TICKET':'EVENT TICKET'}</span></div><div className="ticket-facts"><div><small>DATE & TIME</small><b>{dateLabel(e.date,{day:'numeric',month:'long',year:'numeric'})}</b><span>{e.time}</span></div><div><small>VENUE</small><b>{e.venue}</b><span>{e.city}{isMovie(e)&&e.screen?" ? "+e.screen:""}</span></div><div><small>{booking.admissionMode==='ZONE_PASSES'?'YOUR ZONE PASSES':'YOUR SEATS'}</small><b>{formatAdmissionSummary(booking)}</b><span>{getBookingQuantity(booking)} {getBookingQuantity(booking)===1?'guest':'guests'}</span>{booking.admissionMode==='ZONE_PASSES'&&<span className="ticket-zone-types">{booking.zoneItems?.map(item=><small key={item.zoneId}>{item.zoneName}: {admissionDescription(item.admissionType)}</small>)}No numbered seat is reserved.</span>}</div><div><small>BOOKING REFERENCE</small><b>{booking.id}</b><span>{money(booking.total)} · {DEMO_MODE?'Demo payment':'Razorpay'}</span></div></div><div className="ticket-tear"/><div className="ticket-qr">{qr&&!cancelled&&<img src={qr} alt="Ticket QR identifier"/>}<div><b>{cancelled?'This ticket has been cancelled.':'Your good-time pass.'}</b><p>{cancelled?'This code is no longer valid.':(DEMO_MODE?'Keep this handy for your demo check-in.':'Keep this handy for entry at the venue.')}</p>{!cancelled&&<code>{booking.ticketCode}</code>}{booking.refundAmount!==undefined&&<p>Demo refund ? {money(booking.refundAmount)}</p>}<small>{DEMO_MODE?'Fictional event. This demo ticket does not grant admission.':booking.admissionMode==='ZONE_PASSES'?'Valid for the listed event, zones and guest quantities. No numbered seat is reserved.':'Valid for the listed event and numbered seats. Refunds follow the booking policy.'}</small></div></div></div></section><aside className="ticket-actions"><h2>Ticket options</h2><p className="muted">All the details, right where you need them.</p><button className="button primary full" disabled={cancelled} onClick={()=>window.print()}><Download size={17}/> Print / save ticket</button><Link className="button secondary full" to="/bookings"><Ticket size={17}/> My tickets</Link><Link className="text-link" to={`/events/${e.id}`}>View event details <ArrowUpRight size={15}/></Link><div className="surface"><h3><CircleHelp size={17}/> Before you go</h3><p>Arrive 45 minutes early. Bring a valid ID and your digital ticket.</p><p>Need accessible entry assistance? Ask the venue crew when you arrive.</p></div>{!cancelled&&canCancelBooking(booking)&&<button className="text-button danger" onClick={()=>setCancelOpen(true)}>Cancel this booking</button>}</aside></div>{cancelOpen&&<Modal title="Cancel your plan?" onClose={()=>setCancelOpen(false)}><p className="muted">This will cancel your {DEMO_MODE?'demo ':''}booking for {e.title} and release {getBookingQuantity(booking)} tickets. {DEMO_MODE ? refundTerms : 'Cancellation closes 24 hours before the event.'} {DEMO_MODE?`Paid ${money(booking.total)}. Estimated demo refund ${money(demoRefund(booking,e).amount)} (${demoRefund(booking,e).percent}% of ticket price). Calculated when confirmed.`:'Any eligible captured payment is queued for refund; check Payment history for the provider-confirmed status.'}</p><div className="dialog-actions"><button className="button secondary" onClick={()=>setCancelOpen(false)}>Keep my booking</button><button className="button danger-button" disabled={cancelling} onClick={async()=>{setCancelling(true);try{await cancelBooking(booking.id);setCancelOpen(false);navigate('/bookings?tab=Cancelled');toast('Ticket successfully cancelled.')}catch(err){toast((err as Error).message)}finally{setCancelling(false)}}}>{cancelling?'Cancelling?':'Yes, cancel booking'}</button></div></Modal>}</div>
}

function Bookings(){const [params]=useSearchParams();const [tab,setTab]=useState(()=>params.get('tab')==='Cancelled'?'Cancelled':'Upcoming');if(!getUser())return <AuthRequired returnTo="/bookings"/>;const bookings=getBookings().filter(b=>events.some(e=>e.id===b.eventId)).filter(b=>tab==='Cancelled'?b.status==='CANCELLED':b.status!=='CANCELLED'&&(tab==='Upcoming'?eventInstant(events.find(e=>e.id===b.eventId)!).getTime()>Date.now():eventInstant(events.find(e=>e.id===b.eventId)!).getTime()<=Date.now()));return <div className="container page-pad"><div className="page-heading"><span className="eyebrow purple">PLANS WORTH KEEPING</span><h1>My tickets</h1><p>View your tickets, booking details and cancellations.</p></div><div className="underline-tabs">{['Upcoming','Past','Cancelled'].map(t=><button className={t===tab?'active':''} key={t} onClick={()=>setTab(t)}>{t}</button>)}</div><div className="booking-list">{bookings.map(b=>{const e=events.find(x=>x.id===b.eventId);return e&&<article className="booking-card" key={b.id}><img src={e.image} alt=""/><div><span className={`status-chip ${b.status==='CANCELLED'?'red':'green'}`}>{b.status}</span><h2>{e.title}</h2><p><CalendarDays size={14}/>{dateLabel(e.date,{weekday:'short',day:'numeric',month:'long'})} · {e.time}</p><p><MapPin size={14}/>{e.venue}, {e.city}</p><span className="fineprint">{getBookingQuantity(b)} tickets · {formatAdmissionSummary(b)} · {money(b.total)}</span></div><Link className="button secondary" to={`/booking/${b.id}`}>View {b.status==='CANCELLED'?'details':'ticket'} <ArrowUpRight size={16}/></Link></article>})}</div>{!bookings.length&&<Empty icon={<Ticket/>} title={tab==='Upcoming'?'Your calendar has room for a good story.':`No ${tab.toLowerCase()} bookings yet.`} text="The best plans start with a little curiosity. Find something that feels like you." action={<Link to="/events" className="button primary">Find your next experience <ArrowUpRight size={16}/></Link>}/>}</div>}
function Saved(){const saved=events.filter(e=>getSaved().includes(e.id)&&e.status!=='DRAFT');return <div className="container page-pad"><div className="page-heading"><span className="eyebrow purple">FOR YOUR SOMEDAY-SOON LIST</span><h1>A few things caught your eye.</h1><p>Save the maybes. Come back for the memories.</p></div>{saved.length?<div className="event-grid">{saved.map(e=><EventCard event={e} key={e.id}/>)}</div>:<Empty icon={<Heart/>} title="Good things are worth saving." text="Tap the heart on an event to keep it here. Your next plan might already be waiting." action={<Link className="button primary" to="/events">Explore events <ArrowRight size={16}/></Link>}/>}</div>}
const authSchema=z.object({name:z.string().min(2,'Enter at least 2 characters.'),email:z.email('Enter a valid email address.')});
function Auth({register=false}:{register?:boolean}){return DEMO_MODE?<DemoAuth register={register}/>:<AuthScreen register={register} onMessage={toast}/>};
function DemoAuth({register=false}:{register?:boolean}){const [params]=useSearchParams();const navigate=useNavigate();let target=params.get('returnTo')||'/';if(!target.startsWith('/')||target.startsWith('//'))target='/';const {register:field,handleSubmit,formState:{errors}}=useForm<z.infer<typeof authSchema>>({resolver:zodResolver(authSchema),defaultValues:{name:'Arjun Rao',email:'arjun@example.com'}});return <div className="container auth-layout"><div className="auth-art"><img src="https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1000&q=85" alt="A live concert under colourful lights"/><div/><span className="eyebrow">LESS SOMEDAY. MORE TONIGHT.</span><h1>Your next<br/>“remember<br/>when?”<em>starts here.</em></h1><p>Great experiences. Better stories.</p></div><div className="auth-form-wrap"><span className="brand-mark"><Ticket size={23}/></span><span className="eyebrow purple">WELCOME TO THE FRONT</span><h1>{register?'Make room for good times.':'Good to have you here.'}</h1><p className="muted">{register?'Create a demo profile to start exploring.':'Continue with a demo profile to reserve your spot.'}</p><form onSubmit={handleSubmit(v=>{setDemoUser(v.name,v.email,'CUSTOMER');toast('Your demo profile is ready');navigate(target,{replace:true})})}><label>Your name<input {...field('name')} autoComplete="name"/>{errors.name&&<span className="field-error">{errors.name.message}</span>}</label><label>Email address<input type="email" {...field('email')} autoComplete="email"/>{errors.email&&<span className="field-error">{errors.email.message}</span>}</label><button className="button primary full" type="submit">{register?'Create demo profile':'Continue in demo'} <ArrowRight size={17}/></button></form><div className="demo-callout"><ShieldCheck size={18}/><p><b>You’re exploring the interactive demo.</b><br/>Use sample details. No password, email verification or real account is created. Secure JWT authentication is implemented in the separate Spring services.</p></div><p className="auth-switch">{register?'Already exploring?':'New around here?'} <Link to={`${register?'/login':'/register'}?returnTo=${encodeURIComponent(target)}`}>{register?'Continue':'Create a demo profile'}</Link></p></div></div>}
function Profile({theme,setTheme}:{theme:string;setTheme:(s:string)=>void}){const user=getUser();const [name,setName]=useState(user?.name||'');const [email,setEmail]=useState(user?.email||'');const navigate=useNavigate();if(!user)return <AuthRequired returnTo="/profile"/>;return <div className="container page-pad profile-page"><div className="page-heading"><span className="eyebrow purple">YOUR LITTLE CORNER</span><h1>Hey, {user.name.split(' ')[0]}.</h1><p>Make StageFront feel a little more like you.</p></div><div className="profile-grid"><section className="surface form-section"><h2><UserRound size={21}/> {DEMO_MODE?'Your demo profile':'Your profile'}</h2><form onSubmit={async e=>{e.preventDefault();try{await updateProfile(name,email);toast('Profile updated')}catch(error){toast((error as Error).message)}}}><label>Full name<input value={name} onChange={e=>setName(e.target.value)} minLength={2} required/></label><label>Email address<input type="email" value={email} disabled={!DEMO_MODE} onChange={e=>setEmail(e.target.value)} required/></label><button className="button primary">Save changes <Check size={16}/></button></form></section><section className="surface form-section"><h2><Settings2 size={21}/> Make yourself comfortable</h2><p className="muted">Choose the view that feels right.</p><div className="theme-options"><button className={theme==='light'?'active':''} onClick={()=>setTheme('light')}><Sun/>Light</button><button className={theme==='dark'?'active':''} onClick={()=>setTheme('dark')}><Moon/>Dark</button></div><div className="profile-links"><Link to="/bookings"><Ticket size={17}/> My tickets <ArrowUpRight size={15}/></Link><Link to="/payments"><CreditCard size={17}/> Payment history <ArrowUpRight size={15}/></Link><Link to="/saved"><Heart size={17}/> Saved events <ArrowUpRight size={15}/></Link><Link to="/admin"><BarChart3 size={17}/> {user.role==='CUSTOMER'?'Become an admin':'Open workspace'} <ArrowUpRight size={15}/></Link></div><button className="text-button danger" onClick={async()=>{try{await logout();navigate('/');toast('Signed out')}catch(e){toast((e as Error).message)}}}><LogOut size={16}/> Sign out</button></section></div></div>}

function Admin(){
 const [drawer,setDrawer]=useState(false);const location=useLocation();const navigate=useNavigate();const tabFromPath=()=>({events:'Events',bookings:'Bookings',venues:'Venues',payments:'Payments',users:'Users'}[location.pathname.split('/').pop()||'']||'Overview');const [tab,setTab]=useState(tabFromPath);useEffect(()=>{setTab(tabFromPath());setDrawer(false)},[location.pathname]);const [edit,setEdit]=useState<EventRecord|null>(null);const [create,setCreate]=useState(false);const [query,setQuery]=useState('');const user=getUser();const all=getAllBookings();const live=all.filter(b=>b.status==='CONFIRMED');const revenue=live.reduce((s,b)=>s+b.total,0);
 if(!user)return <AuthRequired returnTo="/admin"/>;
 if(user.role==='CUSTOMER')return <div className="container page-pad"><div className="management-intro surface"><span className="brand-mark"><BarChart3/></span><span className="eyebrow purple">EVENT MANAGEMENT</span><h1>Create your events.</h1><p>Become an administrator to access the dashboard and publish events.</p><button className="button primary" onClick={async()=>{try{await becomeAdmin();toast('Administrator access enabled')}catch(error){toast((error as Error).message)}}}>Become an admin <ArrowRight size={16}/></button></div></div>;
 const categoryCounts=categories.slice(1).map(category=>events.filter(event=>event.category===category.name&&event.status==='ON_SALE').length);const maxCategoryCount=Math.max(1,...categoryCounts);
 const isAdmin=user.role==='ADMIN';const tabs=isAdmin?['Overview','Events','Venues','Bookings','Payments','Users']:['Overview','Events','Venues','Bookings'];const listed=events.filter(e=>`${e.title} ${e.city}`.toLowerCase().includes(query.toLowerCase()));
 return <div className="container page-pad admin-page"><div className="admin-heading"><div><span className="eyebrow purple">STAFF WORKSPACE</span><h1>{tab==='Overview'?'Workspace overview':tab}</h1><p>{user.role==='ADMIN'?'Administrator':'Event manager'} · {DEMO_MODE?'Shared browser demo catalogue':'Server-authorized management'}</p></div><button className="button primary" onClick={()=>setCreate(true)}><Plus size={17}/> Create event</button></div><div className="admin-layout"><button className="workspace-toggle button secondary" aria-expanded={drawer} aria-controls="workspace-nav" onClick={()=>setDrawer(!drawer)}><Menu size={16}/>{tab}</button><nav id="workspace-nav" className={drawer?"admin-sidebar expanded":"admin-sidebar"} aria-label="Staff workspace">{tabs.map(t=><button key={t} className={tab===t?'active':''} onClick={()=>{setTab(t);navigate(t==='Overview'?'/admin':`/admin/${t.toLowerCase()}`)}}>{t==='Overview'?<BarChart3 size={18}/>:t==='Events'?<CalendarDays size={18}/>:t==='Venues'?<MapPin size={18}/>:t==='Users'?<Users size={18}/>:<Ticket size={18}/>} {t==='Payments'?'Payments & refunds':t}</button>)}<Link to="/" className="text-link"><ArrowLeft size={16}/> Customer view</Link><div className="demo-callout">{DEMO_MODE?<>Preview workspace<br/>No real transactions.</>:<>Live services<br/>Permissions enforced by server.</>}</div></nav><section className="admin-content">{tab==='Overview'?<><PerformanceInventory/><div className="stat-grid"><Stat title={DEMO_MODE?"Demo booking value":"Verified booking value"} value={money(revenue)} icon={<CreditCard/>}/><Stat title="Confirmed bookings" value={String(live.length)} icon={<Ticket/>}/><Stat title="Published events" value={String(events.filter(e=>e.status==='ON_SALE').length)} icon={<CalendarDays/>}/><Stat title="Tickets reserved" value={String(live.reduce((s,b)=>s+getBookingQuantity(b),0))} icon={<Armchair/>}/></div><div className="surface dashboard-chart"><div><h2>Catalogue at a glance</h2><span className="muted">{DEMO_MODE?'Published demo events by category':'Published events by category'}</span></div><div className="chart-bars">{categories.slice(1).map(c=>{const n=events.filter(e=>e.category===c.name&&e.status==='ON_SALE').length;return <div key={c.name}><span>{n}</span><div style={{height:`${n/maxCategoryCount*150}px`}}/><small>{c.name}</small></div>})}</div></div><div className="surface admin-table-wrap"><div className="table-title"><h2>Recent bookings</h2><button className="text-link" onClick={()=>{setTab('Bookings');navigate('/admin/bookings')}}>View all <ArrowUpRight size={15}/></button></div>{all.length?<BookingTable bookings={all.slice(0,5)}/>:<p className="table-empty">{DEMO_MODE?'Bookings will appear here when a demo customer confirms their tickets.':'Verified bookings will appear here after payment capture.'}</p>}</div></>:tab==='Events'?<div className="surface admin-table-wrap"><div className="table-title"><h2>Event catalogue <small>({events.length})</small></h2><div className="listing-search"><Search size={16}/><input aria-label="Search management events" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find an event..."/></div></div><div className="table-scroll"><table><thead><tr><th>Event</th><th>Date & city</th><th>From</th><th>Status</th><th>Actions</th></tr></thead><tbody>{listed.map(e=><tr key={e.id}><td><b>{e.title}</b><small>{e.category}</small></td><td>{dateLabel(e.date)}<small>{e.city}</small></td><td>{money(e.price)}</td><td><span className={`status-chip ${eventBookable(e)?'green':e.status==='CANCELLED'?'red':'neutral'}`}>{eventLabel(e)}</span></td><td><div className="table-actions"><button title="Edit event" aria-label={`Edit ${e.title}`} onClick={()=>setEdit(e)}><Settings2 size={16}/></button>{e.status!=='DRAFT'&&<Link title="Preview event" aria-label={`Preview ${e.title}`} to={`/events/${e.id}`}><Eye size={16}/></Link>}</div></td></tr>)}</tbody></table></div></div>:tab==='Bookings'?<div className="surface admin-table-wrap"><div className="table-title"><h2>{DEMO_MODE?'All demo bookings':'All bookings'}</h2><span className="muted">{all.length} total</span></div>{all.length?<BookingTable bookings={all}/>:<Empty icon={<Ticket/>} title="The first plan is yet to happen." text="Confirmed bookings will appear here."/>}</div>:tab==='Payments'&&isAdmin?<PaymentHistory admin/>:tab==='Venues'?<VenueManagement/>:isAdmin?<UserManagement/>:<Navigate to="/admin" replace/>}</section></div>{(create||edit)&&<EventEditor event={edit} onClose={()=>{setEdit(null);setCreate(false)}}/>}</div>
}
function BookingTable({bookings}:{bookings:Booking[]}){return <div className="table-scroll"><table><thead><tr><th>Reference</th><th>Event</th><th>Tickets / seats</th><th>Amount</th><th>Status</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td><b>{b.id}</b><small>{dateLabel(new Date(b.createdAt).toISOString())}</small></td><td>{events.find(e=>e.id===b.eventId)?.title||'Event'}</td><td>{formatAdmissionSummary(b)}</td><td>{money(b.total)}</td><td><span className={`status-chip ${b.status==='CONFIRMED'?'green':'red'}`}>{b.status}</span></td></tr>)}</tbody></table></div>}
function Stat({title,value,icon}:{title:string;value:string;icon:ReactNode}){return <div className="surface stat-card"><span>{title}{icon}</span><b>{value}</b><small>{DEMO_MODE?'From this demo workspace':'From persisted bookings'}</small></div>}
function EventEditor({event,onClose}:{event:EventRecord|null;onClose:()=>void}){return <Modal title={event?'Edit the experience':'Create something worth showing up for'} onClose={onClose} wide><CreatorEventForm event={event} onClose={onClose} onMessage={toast}/></Modal>}

function Empty({icon,title,text,action}:{icon:ReactNode;title:string;text:string;action?:ReactNode}){return <div className="empty-state"><span className="empty-icon">{icon}</span><h2>{title}</h2><p>{text}</p>{action}</div>}
function NotFound(){return <Empty icon={<CircleHelp/>} title="That experience isn’t here." text="It may have moved or isn't available yet. Let's find your next plan." action={<Link className="button primary" to="/events">Explore events <ArrowRight size={16}/></Link>}/>}
function AuthRequired({returnTo}:{returnTo:string}){return <Empty icon={<UserRound/>} title="Your plans deserve a place." text={DEMO_MODE?'Continue with a demo profile to reserve tickets and keep your bookings together.':'Sign in to reserve seats and keep your tickets together.'} action={<Link className="button primary" to={`/login?returnTo=${encodeURIComponent(returnTo)}`}>{DEMO_MODE?'Continue in demo':'Sign in'} <ArrowRight size={16}/></Link>}/>}

export default App;
