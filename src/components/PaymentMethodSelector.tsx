import {CreditCard,Smartphone,Wallet,ShieldCheck,ArrowUpRight,QrCode} from 'lucide-react';
import type {PaymentMethod} from '../lib/payment-methods';
type Props={value:PaymentMethod;onChange:(value:PaymentMethod)=>void;disabled?:boolean;providerReady:boolean;demo?:boolean};
export default function PaymentMethodSelector({value,onChange,disabled=false,providerReady,demo=false}:Props){
 const methods=[
  {id:'upi' as const,title:'UPI',detail:'UPI apps or scan & pay',Icon:Smartphone},
  {id:'card' as const,title:'Credit / debit card',detail:'Enter details in secure checkout',Icon:CreditCard},
  {id:'razorpay' as const,title:'More options',detail:'All available Razorpay methods',Icon:Wallet},
 ];
 return <div className="payment-method-picker">
  <div className="payment-provider-heading"><span><ShieldCheck size={16}/> Payments powered by <b>Razorpay</b></span><span className="provider-wordmark">razorpay<span>↗</span></span></div>
  <fieldset className="payment-method-fieldset" disabled={disabled||demo} aria-describedby="payment-method-guidance">
   <legend>Choose how to pay</legend>
   <div className="payment-method-grid">{methods.map(({id,title,detail,Icon})=><label className={`payment-method-choice ${value===id?'selected':''}`} key={id}><input type="radio" name="stagefront-payment-method" value={id} checked={value===id} onChange={()=>onChange(id)}/><Icon size={24}/><span className="method-title">{title}</span><span className="method-description">{detail}</span></label>)}</div>
  </fieldset>
  <div id="payment-method-guidance" className="payment-method-guidance" role="status">
   {value==='upi'?<><QrCode size={27}/><div><b>Approve with your UPI app</b><p>Continue to Razorpay to open an available UPI app or scan its payment QR. Approve the payment in your UPI app.</p><small>Your UPI PIN stays in your UPI app.</small></div></>:value==='card'?<><CreditCard size={27}/><div><b>Enter your card details securely</b><p>Continue to Razorpay to enter your card number, expiry date, CVV and cardholder details. Complete bank verification if requested.</p><small>StageFront does not receive or store your card number, CVV or bank OTP.</small></div></>:<><Wallet size={27}/><div><b>Find the payment option that suits you</b><p>Razorpay opens with UPI and cards highlighted, plus other payment methods available for this order.</p><small>Available methods depend on your bank, device and the payment provider.</small></div></>}
  </div>
  <p className="payment-next-step"><ArrowUpRight size={14}/>{demo?'Demo mode simulates a booking; no payment details are collected.':'The Pay button opens Razorpay’s secure payment window on this page.'}</p>
  {!demo&&!providerReady&&<div className="payment-unavailable" role="status">Payments are temporarily unavailable. You can choose a method, but payment cannot start until checkout is available.</div>}
 </div>;
}
