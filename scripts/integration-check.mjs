import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=process.env.TEST_API_BASE||'http://127.0.0.1:8080/api';
if(!['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname))throw new Error('This fixture-writing integration check is restricted to localhost.');
const results=[];
async function call(path,{method='GET',body,token,status=200,headers={}}={}){const response=await fetch(base+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined});const text=await response.text();let data;try{data=text?JSON.parse(text):undefined}catch{data=text}assert.equal(response.status,status,`${method} ${path}: ${response.status} ${JSON.stringify(data)}`);return data}
function pass(name){results.push({check:name,status:'PASS'});console.log('PASS',name)}
try{
 const catalogue=await call('/events');assert(catalogue.some(e=>e.city==='Vijayawada'));assert(catalogue.some(e=>e.city==='Guntur'));pass('Vijayawada and Guntur persisted catalogue');
 const config=await call('/payments/config');assert.equal(config.enabled,false);pass('Missing Razorpay keys safely disable payment');
 const password='Local-Test-Only-2026!';const email=`phase-${Date.now()}@example.test`;
 const customer=await call('/auth/register',{method:'POST',body:{name:'Phase Test Customer',email,password}});assert.equal(customer.user.role,'CUSTOMER');pass('Registration returns customer role and signed access token');
 for (const category of ['Music','Movies','Comedy','Sports','Festivals','Workshops','Theatre']) {
   assert(new Set(catalogue.filter(event=>event.category===category).map(event=>event.title)).size >= 2, category);
 }
 const matching=await call('/events?category=Movies&city=Guntur&minPrice=180&maxPrice=180');
 assert(matching.length && matching.every(event=>event.city==='Guntur' && event.category==='Movies' && event.price===180));
 await call('/events?minPrice=200&maxPrice=100',{status:400});
 const review={rating:4,comment:'Clear city filters'};
 await call('/feedback',{method:'PUT',body:review,status:401});
 await call('/feedback',{method:'PUT',body:{...review,rating:6},token:customer.accessToken,status:400});
 await call('/feedback',{method:'PUT',body:review,token:customer.accessToken,status:204});
 pass('Catalogue coverage, inclusive price range and authenticated feedback');
 const adminPassword=process.env.TEST_ADMIN_PASSWORD||'StageFront-Test-Only-2026!';
 const admin=await call('/auth/login',{method:'POST',body:{email:'admin@stagefront.local',password:adminPassword}});
 await call('/venues',{method:'POST',body:{name:'Forbidden',city:'Tenali',address:'Road',capacity:96},token:customer.accessToken,status:403});pass('Customer cannot create venues');
 await call('/venues',{method:'POST',body:{name:'Invalid Pin',city:'Tenali',address:'Road',capacity:96,latitude:99,longitude:80},token:admin.accessToken,status:400});pass('Invalid venue coordinate rejected');
 const venue=await call('/venues',{method:'POST',body:{name:'Phase Verification Hall',city:'Tenali',address:'Demo Main Road, Tenali',capacity:96,latitude:16.2428,longitude:80.6400},token:admin.accessToken});
 const start=new Date(Date.now()+14*86400000),end=new Date(start.getTime()+3*3600000);
 const input={title:'Phase verification event',category:'Music',city:'Tenali',venueId:venue.id,startTime:start.toISOString(),endTime:end.toISOString(),salesStartAt:new Date(Date.now()-60000).toISOString(),salesEndAt:new Date(start.getTime()-60000).toISOString(),price:500,description:'Local integration test event. Not a real event.',image:'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1000'};
 const event=await call('/events',{method:'POST',body:input,token:admin.accessToken});await call(`/events/${event.id}/publish`,{method:'POST',token:admin.accessToken});
 const publicEvent=await call(`/events/${event.id}`);assert.equal(publicEvent.city,'Tenali');assert.equal(publicEvent.latitude,16.2428);const seats=await call(`/events/${event.id}/seats`);assert.equal(seats.length,96);pass('Custom city, venue pin, generated seat map and event publishing');
 await call(`/events/${event.id}`,{method:'PATCH',body:input,token:admin.accessToken,status:409});pass('Published venue/schedule cannot be silently changed');
 const hold=await call('/bookings/holds',{method:'POST',body:{eventId:event.id,seatIds:['A1','A2']},token:customer.accessToken});assert.equal(hold.status,'HELD');
 const available=await call(`/events/${event.id}/availability`,{token:customer.accessToken});assert.equal(available.seats.find(s=>s.seat_id==='A1').my_hold_id,hold.id);pass('Server hold and owner-aware live availability');
 await call('/payments/orders',{method:'POST',body:{bookingId:hold.id},token:customer.accessToken,status:503});pass('Payment creation blocked without provider keys');
 await call(`/bookings/${hold.id}/confirm`,{method:'POST',body:{paymentMode:'DEMO'},headers:{'Idempotency-Key':'live-demo-bypass-check'},token:customer.accessToken,status:503});pass('Demo confirmation cannot bypass Razorpay in live mode');
 await call(`/bookings/holds/${hold.id}`,{method:'DELETE',token:customer.accessToken});assert.equal((await call(`/events/${event.id}/availability`)).seats.find(s=>s.seat_id==='A1').state,'AVAILABLE');pass('Released hold frees actual inventory');
 const denied=await call('/payments/webhook',{method:'POST',body:{event:'payment.captured'},status:400});assert(denied);pass('Unsigned payment webhook is rejected');
 await call('/admin/payments',{token:admin.accessToken});pass('Administrator payment monitoring endpoint');
 const controller=new AbortController();const stream=await fetch(`${base}/events/${event.id}/stream`,{signal:controller.signal});assert.equal(stream.status,200);const chunk=await stream.body.getReader().read();assert(new TextDecoder().decode(chunk.value).includes('availability'));controller.abort();pass('SSE revision updates from running backend');
 await call(`/events/${event.id}/cancel`,{method:'POST',token:admin.accessToken});
 fs.writeFileSync('integration-results.json',JSON.stringify({executedAt:new Date().toISOString(),checks:results},null,2));
}catch(error){console.error(error.message);fs.writeFileSync('integration-results.json',JSON.stringify({checks:results,error:error.message},null,2));process.exitCode=1;}
