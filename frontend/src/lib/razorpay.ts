import {checkoutMethodConfig,type PaymentMethod} from './payment-methods';
import {apiRequest} from './transport';
import {normalizeBooking,refreshBooking,type Booking} from './store';
type Result={razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string};
declare global{interface Window{Razorpay?:new(options:Record<string,unknown>)=>{open:()=>void;on:(name:string,handler:(error:any)=>void)=>void}}}
let scriptPromise:Promise<void>|undefined;
export function loadCheckout(){
 if(window.Razorpay)return Promise.resolve();
 if(scriptPromise)return scriptPromise;
 scriptPromise=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.async=true;
  const fail=(message:string)=>{clearTimeout(timer);script.onload=null;script.onerror=null;script.remove();reject(new Error(message))};
  const timer=setTimeout(()=>fail('Payment checkout timed out. Check your connection and try again.'),20000);
  script.onload=()=>{if(window.Razorpay){clearTimeout(timer);resolve()}else fail('Payment checkout could not initialize. Please try again.')};
  script.onerror=()=>fail('Payment checkout is unavailable. Check your connection.');
  document.head.appendChild(script);
 }).catch(error=>{scriptPromise=undefined;throw error});
 return scriptPromise;
}
export async function payWithRazorpay(bookingId:string,contact:{name:string;email:string},method:PaymentMethod='razorpay'):Promise<Booking>{
 const config=checkoutMethodConfig(method);
 const order=await apiRequest<{orderId:string;keyId:string;amount:number;currency:string;mode:string}>('/payments/orders',{method:'POST',body:JSON.stringify({bookingId})});
 await loadCheckout();
 const result=await new Promise<Result>((resolve,reject)=>{
  let completed=false,lastFailure=false;
  const checkout=new window.Razorpay!({
   key:order.keyId,amount:order.amount,currency:order.currency,order_id:order.orderId,
   name:'StageFront Events',description:'Event tickets',prefill:{name:contact.name,email:contact.email},
   config,theme:{color:'#7651d0'},
   handler:(result:Result)=>{if(completed)return;completed=true;resolve(result)},
   modal:{ondismiss:()=>{if(completed)return;completed=true;reject(new Error(lastFailure?'The last payment attempt failed. Check Payment history before trying again. Your original hold expiry is unchanged.':'Checkout was closed. Your hold remains active until its original expiry.'))}}
  });
  // Razorpay supports retries inside the same window. A failed attempt must not
  // discard a later successful callback or trigger a duplicate order.
  checkout.on('payment.failed',()=>{if(!completed)lastFailure=true});
  checkout.open();
 });

 let response=await apiRequest<any>('/payments/verify',{method:'POST',body:JSON.stringify({bookingId,orderId:result.razorpay_order_id,paymentId:result.razorpay_payment_id,signature:result.razorpay_signature})});
 for(let attempt=0;attempt<20;attempt++){
  if(response.booking.status==='CONFIRMED'){await refreshBooking(bookingId);return normalizeBooking(response.booking)}
  if(['REFUND_REQUIRED','REFUND_PROCESSING','REFUND_PENDING','REFUNDED','REVIEW'].includes(response.paymentStatus)){await refreshBooking(bookingId);throw new Error('Payment needs reconciliation or refund because the hold could not be confirmed. See Payment history; do not pay again.')}
  await new Promise(resolve=>setTimeout(resolve,1500));response=await apiRequest<any>(`/payments/bookings/${bookingId}`);
 }
 throw new Error('Payment verification is still processing. Open Payment history before attempting another payment.');
}
