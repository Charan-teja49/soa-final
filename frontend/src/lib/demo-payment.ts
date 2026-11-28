import type { PaymentMethod } from './payment-methods';

/** Transient, format-only inputs for the local payment simulator. */
export interface DemoPaymentDetails {
  upi: string;
  cardholder: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
  walletMobile: string;
}

export function blankDemoPaymentDetails(): DemoPaymentDetails {
  return { upi: '', cardholder: '', cardNumber: '', expiry: '', cvv: '', walletMobile: '' };
}

export function demoPaymentFields(method: PaymentMethod): readonly (keyof DemoPaymentDetails)[] {
  switch (method) {
    case 'upi': return ['upi'];
    case 'card': return ['cardholder', 'cardNumber', 'expiry', 'cvv'];
    case 'razorpay': return ['walletMobile'];
    default: throw new Error('Choose a supported payment method.');
  }
}

function validMobile(value: string): boolean {
  return /^(?:\+?91[ -]?)?\d(?:[ -]?\d){9}$/.test(value.trim());
}

export function validDemoUpi(value: string): boolean {
  const address = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,255}@[a-zA-Z][a-zA-Z0-9]{0,63}$/;
  return address.test(value.trim()) || validMobile(value);
}

function validExpiry(value: string): boolean {
  const parts = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2}|\d{4})$/.exec(value.trim());
  if (!parts) return false;
  const month = Number(parts[1]);
  const year = parts[2].length === 2 ? 2000 + Number(parts[2]) : Number(parts[2]);
  const today = new Date();
  return year > today.getFullYear() || (year === today.getFullYear() && month >= today.getMonth() + 1);
}

export function demoPaymentFieldError(field: keyof DemoPaymentDetails, value: string): string | undefined {
  const entry = value.trim();
  switch (field) {
    case 'upi':
      if (!validDemoUpi(entry)) return 'Enter a valid UPI ID such as 9876543210@ybl, or a 10-digit mobile number.';
      break;
    case 'cardholder':
      if (!entry) return 'Enter a name for your demo card.';
      break;
    case 'cardNumber':
      if (!/^\d(?:[ -]?\d){12,18}$/.test(entry)) return 'Enter 13 to 19 card digits. Spaces and hyphens are welcome.';
      break;
    case 'expiry':
      if (!validExpiry(entry)) return 'Enter the current month or a future expiry in MM/YY or MM/YYYY format.';
      break;
    case 'cvv':
      if (!/^\d{3,4}$/.test(entry)) return 'Enter a 3- or 4-digit demo security code.';
      break;
    case 'walletMobile':
      if (!validMobile(entry)) return 'Enter a 10-digit wallet mobile number, optionally starting with +91.';
      break;
  }
}

export function validateDemoPayment(method: PaymentMethod, details: DemoPaymentDetails | string): void {
  // Earlier callers passed the UPI entry directly.
  const inputs = typeof details === 'string' ? { ...blankDemoPaymentDetails(), upi: details } : details;
  for (const field of demoPaymentFields(method)) {
    const message = demoPaymentFieldError(field, inputs[field]);
    if (message) throw new Error(message);
  }
}

function sampleDigits(count: number): string {
  return Math.floor(Math.random() * 10 ** count).toString().padStart(count, '0');
}

export function generateDemoPaymentDetails(method: PaymentMethod): DemoPaymentDetails {
  const details = blankDemoPaymentDetails();
  switch (method) {
    case 'upi':
      details.upi = `9${sampleDigits(9)}@ybl`;
      break;
    case 'card': {
      const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
      const year = String(new Date().getFullYear() + 3).slice(-2);
      details.cardholder = 'Demo Guest';
      details.cardNumber = `4242 0000 ${sampleDigits(4)} ${sampleDigits(4)}`;
      details.expiry = `${month}/${year}`;
      details.cvv = sampleDigits(3);
      break;
    }
    case 'razorpay':
      details.walletMobile = `9${sampleDigits(9)}`;
      break;
    default: throw new Error('Choose a supported payment method.');
  }
  return details;
}
