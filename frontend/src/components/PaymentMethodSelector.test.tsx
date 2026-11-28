import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { blankDemoPaymentDetails, type DemoPaymentDetails } from '../lib/demo-payment';
import type { PaymentMethod } from '../lib/payment-methods';
import PaymentMethodSelector from './PaymentMethodSelector';

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});

function Harness({ ready = true, demo = false, onPay }: {
  ready?: boolean;
  demo?: boolean;
  onPay?: (method: PaymentMethod, details: DemoPaymentDetails) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [details, setDetails] = useState(blankDemoPaymentDetails);
  return <form onSubmit={event => { event.preventDefault(); onPay?.(method, details); }}>
    <PaymentMethodSelector value={method} onChange={setMethod} providerReady={ready} demo={demo}
      demoDetails={details} onDemoDetailsChange={setDetails} />
    <button type="submit">Confirm</button>
  </form>;
}

const radio = (method: PaymentMethod) => host.querySelector<HTMLInputElement>('input[value="' + method + '"]')!;
const confirm = () => host.querySelector<HTMLButtonElement>('button[type=submit]')!;
const sample = () => host.querySelector<HTMLButtonElement>('.demo-fill-button')!;

async function enter(labelText: string, value: string) {
  const label = Array.from(host.querySelectorAll('label')).find(item => item.textContent === labelText)!;
  const input = label.control as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('checkout payment method choices', () => {
  it('lets customers switch between UPI, card and other Razorpay methods', async () => {
    await act(() => root.render(<Harness />));
    expect(radio('upi').checked).toBe(true);
    expect(host.textContent).toContain('Approve with your UPI app');
    await act(() => radio('card').click());
    expect(radio('card').checked).toBe(true);
    expect(host.textContent).toContain('card number, expiry date, CVV');
    await act(() => radio('razorpay').click());
    expect(host.textContent).toContain('other payment methods available for this order');
  });

  it('keeps card numbers, CVV, OTP and UPI PIN entry in the live provider', async () => {
    await act(() => root.render(<Harness />));
    await act(() => radio('card').click());
    expect(Array.from(host.querySelectorAll('input')).every(input => input.type === 'radio')).toBe(true);
    expect(host.textContent).toContain('StageFront does not receive or store your card number');
    await act(() => radio('upi').click());
    expect(host.textContent).toContain('Your UPI PIN stays in your UPI app');
  });

  it('shows unavailable checkout while letting customers review the methods', async () => {
    await act(() => root.render(<Harness ready={false} />));
    expect(host.textContent).toContain('Payments are temporarily unavailable');
    await act(() => radio('card').click());
    expect(radio('card').checked).toBe(true);
  });

  it('prevents switching method while a checkout is in progress', async () => {
    const change = vi.fn();
    await act(() => root.render(<PaymentMethodSelector value="upi" onChange={change} disabled providerReady />));
    await act(() => radio('card').click());
    expect(change).not.toHaveBeenCalled();
    expect(host.querySelector('fieldset')?.disabled).toBe(true);
  });

  it('accepts an edited UPI ID or mobile and identifies malformed input at the field', async () => {
    const pay = vi.fn();
    await act(() => root.render(<Harness demo onPay={pay} />));
    const field = host.querySelector<HTMLInputElement>('input[placeholder="9876543210@ybl"]')!;
    await enter('UPI ID or mobile number', 'missing-handle@');
    await act(() => confirm().click());
    expect(pay).not.toHaveBeenCalled();
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBeTruthy();
    for (const upi of ['9876500001@okaxis', 'demo.person@mybank', '+91 87654 32109']) {
      await enter('UPI ID or mobile number', upi);
      await act(() => confirm().click());
      expect(pay).toHaveBeenLastCalledWith('upi', expect.objectContaining({ upi }));
      expect(field.hasAttribute('aria-invalid')).toBe(false);
    }
  });

  it('generates complete details for each method and retains edits while switching', async () => {
    const pay = vi.fn();
    await act(() => root.render(<Harness demo onPay={pay} />));
    for (const method of ['upi', 'card', 'razorpay'] as const) {
      await act(() => radio(method).click());
      await act(() => sample().click());
      expect(host.textContent).toContain('Sample payment details filled.');
      await act(() => confirm().click());
      expect(pay).toHaveBeenLastCalledWith(method, expect.any(Object));
      if (method === 'card') {
        await enter('Name on card', 'Kavya Das');
        await enter('Card number', '7123 4567 8901 2345');
      }
      if (method === 'razorpay') {
        await enter('Wallet mobile number', '91234 56780');
        await act(() => confirm().click());
        expect(pay).toHaveBeenLastCalledWith('razorpay', expect.objectContaining({ walletMobile: '91234 56780' }));
      }
    }
    await act(() => radio('card').click());
    await act(() => confirm().click());
    expect(pay).toHaveBeenLastCalledWith('card', expect.objectContaining({ cardholder: 'Kavya Das', cardNumber: '7123 4567 8901 2345' }));
  });
});
