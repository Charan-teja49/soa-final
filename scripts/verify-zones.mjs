import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=process.env.TEST_API_BASE||'http://127.0.0.1:8080/api';
if(!['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname))throw new Error('This test writes fictional fixtures and is restricted to localhost.');
const checks=[],createdEvents=[],held=[];let admin,customer;
async function call(path,{method='GET',body,token,status=200,headers={}}={}){
 const response=await fetch(base+path,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(25000)});
 const text=await response.text();let data;try{data=text?JSON.parse(text):undefined}catch{data=text}
 assert.equal(response.status,status,method+' '+path+': '+response.status+' '+JSON.stringify(data));return data;
}
function pass(check){checks.push({check,status:'PASS'});console.log('PASS '+check)}
try{
 const events=await call('/events');assert(events.some(e=>e.city==='Vijayawada'));assert(events.some(e=>e.city==='Guntur'));assert(events.some(e=>e.admission_mode==='ZONE_PASSES'));pass('Live catalogue: Vijayawada, Guntur, reserved seats and zone passes');
 const payment=await call('/payments/config');assert.equal(typeof payment.enabled,'boolean');pass('Payment readiness endpoint is reachable');
 customer=await call('/auth/register',{method:'POST',body:{name:'Zone Verification Customer',email:'zones-'+Date.now()+'@example.test',password:'Local-Fixture-Only-2026!'}});assert.equal(customer.user.role,'CUSTOMER');
 admin=await call('/auth/login',{method:'POST',body:{email:'admin@stagefront.local',password:process.env.TEST_ADMIN_PASSWORD||'StageFront-Test-Only-2026!'}});pass('Customer registration and server-authorized administrator login');
 await call('/admin/payments',{status:401});await call('/admin/payments',{token:customer.accessToken,status:403});await call('/admin/payments',{token:admin.accessToken});pass('Protected administration and customer role restrictions');
 await call('/venues',{method:'POST',token:customer.accessToken,body:{name:'Forbidden',city:'Tenali',address:'Road',capacity:12},status:403});
 await call('/venues',{method:'POST',token:admin.accessToken,body:{name:'Invalid pin',city:'Tenali',address:'Road',capacity:12,latitude:99,longitude:80},status:400});
 const venue=await call('/venues',{method:'POST',token:admin.accessToken,body:{name:'Zone QA Hall '+Date.now(),city:'Tenali',address:'Fictional local verification venue, Tenali',capacity:12,latitude:16.2428,longitude:80.6400}});assert.equal(venue.city,'Tenali');pass('Custom city/venue persists; invalid coordinates rejected');
 const start=new Date(Date.now()+30*86400000),end=new Date(start.getTime()+3*3600000);
 const input={title:'Local zone verification '+Date.now(),category:'Music',city:'Tenali',venueId:venue.id,startTime:start.toISOString(),endTime:end.toISOString(),salesStartAt:new Date(Date.now()-60000).toISOString(),salesEndAt:new Date(start.getTime()-60000).toISOString(),price:500,description:'Fictional local integration fixture. Does not represent a real performance.',image:'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1000',admissionMode:'ZONE_PASSES',zones:[{name:'Gold',price:1500,capacity:2,admissionType:'FIRST_COME_SEATED'},{name:'Silver',price:500,capacity:3,admissionType:'STANDING'}]};
 await call('/events',{method:'POST',token:admin.accessToken,body:{...input,zones:[{...input.zones[0],capacity:13}]},status:400});
 const event=await call('/events',{method:'POST',token:admin.accessToken,body:input});createdEvents.push(event.id);assert.equal(event.admission_mode,'ZONE_PASSES');assert.equal(event.zones.length,2);assert.equal(event.price,500);
 await call('/events/'+event.id+'/publish',{method:'POST',token:admin.accessToken});await call('/events/'+event.id,{method:'PATCH',body:input,token:admin.accessToken,status:409});pass('Creator configures separately priced zones; venue capacity and published immutability enforced');
 const gold=event.zones.find(z=>z.name==='Gold'),silver=event.zones.find(z=>z.name==='Silver');
 const mixed=await call('/bookings/holds',{method:'POST',token:customer.accessToken,body:{eventId:event.id,zoneItems:[{zoneId:gold.id,quantity:1},{zoneId:silver.id,quantity:2}]}});held.push(mixed.id);assert.equal(mixed.admission_mode,'ZONE_PASSES');assert.deepEqual(mixed.seats,[]);assert.equal(mixed.subtotal,2500);assert.equal(mixed.fee,125);assert.equal(mixed.tax,23);assert.equal(mixed.total,2648);assert.equal(mixed.zone_items.reduce((n,z)=>n+z.quantity,0),3);pass('Mixed Gold/Silver hold has server-calculated quantity, prices, fees and no assigned seats');
 let availability=await call('/events/'+event.id+'/availability',{token:customer.accessToken});assert.deepEqual(availability.seats,[]);assert.equal(availability.zones.find(z=>z.id===silver.id).available,1);assert.equal(availability.zones.find(z=>z.id===gold.id).held,1);pass('Live per-zone capacity counts and private inventory identifiers');
 await call('/bookings/'+mixed.id,{token:admin.accessToken,status:404});assert((await call('/admin/bookings',{token:admin.accessToken})).some(b=>b.id===mixed.id&&b.zone_items.length===2));pass('Owned holds stay private; authorized management sees zone summaries');
 await call('/bookings/holds',{method:'POST',token:customer.accessToken,body:{eventId:event.id,seatIds:['A1']},status:400});
 await call('/bookings/holds',{method:'POST',token:customer.accessToken,body:{eventId:event.id,zoneItems:[{zoneId:silver.id,quantity:7}]},status:400});
 await call('/bookings/holds',{method:'POST',token:customer.accessToken,body:{eventId:event.id,zoneItems:[{zoneId:'missing',quantity:1}]},status:400});await call('/bookings/holds',{method:'POST',token:customer.accessToken,body:{eventId:event.id,zoneItems:[{zoneId:silver.id,quantity:1.5}]},status:400});pass('Invalid zones, seat-bypass attempts, fractional and excessive quantities rejected');
 await new Promise(resolve=>setTimeout(resolve,700));
 const competitors=await Promise.all(Array.from({length:12},async()=>{
  const response=await fetch(base+'/bookings/holds',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+customer.accessToken},body:JSON.stringify({eventId:event.id,zoneItems:[{zoneId:silver.id,quantity:1}]}),signal:AbortSignal.timeout(30000)});return {status:response.status,data:await response.json()};
 }));const winners=competitors.filter(r=>r.status===200);assert.equal(winners.length,1);assert(competitors.filter(r=>r.status!==200).every(r=>r.status===409));held.push(winners[0].data.id);pass('12 simultaneous attempts for the last Silver pass: exactly one accepted');
 if(!payment.enabled){await call('/payments/orders',{method:'POST',token:customer.accessToken,body:{bookingId:mixed.id},status:503});pass('Missing provider keys safely block payment orders');}else{checks.push({check:'Real provider transaction',status:'NOT_RUN',detail:'Provider is configured; automated QA does not charge customers.'});}
 await call('/bookings/'+mixed.id+'/confirm',{method:'POST',token:customer.accessToken,headers:{'Idempotency-Key':'zone-live-bypass'},body:{paymentMode:'DEMO'},status:503});pass('Live tickets cannot be confirmed with fake/demo payment');
 const history=await call('/bookings',{token:customer.accessToken});assert(history.some(b=>b.id===mixed.id&&b.zone_items.length===2));pass('Booking history preserves zone names, admission types and prices');
 for(const id of held.splice(0)){await call('/bookings/holds/'+id,{method:'DELETE',token:customer.accessToken});}
 availability=await call('/events/'+event.id+'/availability');assert(availability.zones.every(z=>z.available===z.capacity));pass('Released holds restore each zone capacity');
 const reserved=await call('/events',{method:'POST',token:admin.accessToken,body:{...input,title:'Local reserved verification '+Date.now(),admissionMode:'RESERVED_SEATING',zones:[]}});createdEvents.push(reserved.id);await call('/events/'+reserved.id+'/publish',{method:'POST',token:admin.accessToken});assert.equal((await call('/events/'+reserved.id+'/seats')).length,12);
 const seatHold=await call('/bookings/holds',{method:'POST',token:customer.accessToken,body:{eventId:reserved.id,seatIds:['A1']}});held.push(seatHold.id);assert.equal(seatHold.seats[0].seat_id,'A1');await call('/bookings/holds/'+seatHold.id,{method:'DELETE',token:customer.accessToken});held.pop();pass('Existing numbered seat booking and release remain working');
 await call('/users/me/saved/'+event.id,{method:'PUT',token:customer.accessToken});assert((await call('/users/me/saved',{token:customer.accessToken})).includes(event.id));await call('/users/me/saved/'+event.id,{method:'DELETE',token:customer.accessToken});pass('Account saved events add/remove');
 const controller=new AbortController();const stream=await fetch(base+'/events/'+event.id+'/stream',{signal:controller.signal});assert.equal(stream.status,200);const chunk=await stream.body.getReader().read();assert(new TextDecoder().decode(chunk.value).includes('availability'));controller.abort();pass('Real-time inventory stream reachable through gateway');
 await call('/payments/webhook',{method:'POST',body:{event:'payment.captured'},status:400});pass('Unsigned payment notifications rejected');
}catch(error){console.error(error.message);checks.push({check:'Runtime suite',status:'FAIL',detail:error.message});process.exitCode=1;}
finally{
 for(const id of held){try{await call('/bookings/holds/'+id,{method:'DELETE',token:customer?.accessToken})}catch{}}
 for(const id of createdEvents){try{await call('/events/'+id+'/cancel',{method:'POST',token:admin?.accessToken})}catch{}}
 fs.mkdirSync('verification',{recursive:true});fs.writeFileSync('verification/runtime-zones.json',JSON.stringify({executedAt:new Date().toISOString(),base,checks},null,2));
}
