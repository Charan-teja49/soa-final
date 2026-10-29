import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {act,useState} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import PaymentMethodSelector from './PaymentMethodSelector';
import type {PaymentMethod} from '../lib/payment-methods';
let root:Root,host:HTMLDivElement;
beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;host=document.createElement('div');document.body.append(host);root=createRoot(host)});
afterEach(async()=>{await act(()=>root.unmount());host.remove()});
function Harness({ready=true}:{ready?:boolean}){const [method,setMethod]=useState<PaymentMethod>('upi');return <PaymentMethodSelector value={method} onChange={setMethod} providerReady={ready}/>}
describe('checkout payment method choices',()=>{
 it('lets customers switch between UPI, card and other Razorpay methods',async()=>{await act(()=>root.render(<Harness/>));expect(host.querySelector<HTMLInputElement>('input[value=upi]')?.checked).toBe(true);expect(host.textContent).toContain('Approve with your UPI app');await act(()=>host.querySelector<HTMLInputElement>('input[value=card]')!.click());expect(host.querySelector<HTMLInputElement>('input[value=card]')?.checked).toBe(true);expect(host.textContent).toContain('card number, expiry date, CVV');await act(()=>host.querySelector<HTMLInputElement>('input[value=razorpay]')!.click());expect(host.textContent).toContain('other payment methods available for this order')});
 it('collects no card number, CVV, OTP or UPI PIN on StageFront',async()=>{await act(()=>root.render(<Harness/>));await act(()=>host.querySelector<HTMLInputElement>('input[value=card]')!.click());expect(Array.from(host.querySelectorAll('input')).every(input=>input.type==='radio')).toBe(true);expect(host.querySelector('input[autocomplete=cc-number],input[autocomplete=cc-csc],input[type=password],textarea')).toBeNull();expect(host.textContent).toContain('StageFront does not receive or store your card number');await act(()=>host.querySelector<HTMLInputElement>('input[value=upi]')!.click());expect(host.textContent).toContain('Your UPI PIN stays in your UPI app')});
 it('shows unavailable checkout without preventing customers from viewing methods',async()=>{await act(()=>root.render(<Harness ready={false}/>));expect(host.textContent).toContain('Payments are temporarily unavailable');await act(()=>host.querySelector<HTMLInputElement>('input[value=card]')!.click());expect(host.querySelector<HTMLInputElement>('input[value=card]')?.checked).toBe(true)});
 it('prevents switching method while a checkout is in progress',async()=>{const change=vi.fn();await act(()=>root.render(<PaymentMethodSelector value="upi" onChange={change} disabled providerReady/>));await act(()=>host.querySelector<HTMLInputElement>('input[value=card]')!.click());expect(change).not.toHaveBeenCalled();expect(host.querySelector('fieldset')?.disabled).toBe(true)});
});
