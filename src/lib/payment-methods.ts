export type PaymentMethod='upi'|'card'|'razorpay';

export function paymentButtonLabel(method:PaymentMethod):string {
  switch(method){case 'upi':return 'Pay via UPI';case 'card':return 'Pay by card';case 'razorpay':return 'Pay with Razorpay';default:throw new Error('Choose a supported payment method.');}
}

/** Changes provider presentation only. Amount, order and verification remain server-authoritative. */
export function checkoutMethodConfig(method:PaymentMethod) {
  if(!['upi','card','razorpay'].includes(method))throw new Error('Choose a supported payment method.');
  const upi={name:'Pay via UPI',instruments:[{method:'upi',flows:['intent','qr']}]};
  const card={name:'Pay by credit or debit card',instruments:[{method:'card'}]};
  if(method==='upi')return {display:{blocks:{upi},sequence:['block.upi'],preferences:{show_default_blocks:false}}};
  if(method==='card')return {display:{blocks:{card},sequence:['block.card'],preferences:{show_default_blocks:false}}};
  return {display:{blocks:{upi,card},sequence:['block.upi','block.card'],preferences:{show_default_blocks:true}}};
}
