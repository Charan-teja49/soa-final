import { useId, useState, type HTMLAttributes } from 'react';
import { CreditCard, QrCode, ShieldCheck, Shuffle, Smartphone, Wallet } from 'lucide-react';
import {
  demoPaymentFieldError, demoPaymentFields, generateDemoPaymentDetails, type DemoPaymentDetails,
} from '../lib/demo-payment';
import type { PaymentMethod } from '../lib/payment-methods';
import './payment-method-selector.css';

type DemoFormProps = {
  demoDetails: DemoPaymentDetails;
  onDemoDetailsChange: (details: DemoPaymentDetails) => void;
};
type Props = {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  disabled?: boolean;
  providerReady: boolean;
} & ({ demo: boolean } & DemoFormProps | { demo?: false });

type Field = keyof DemoPaymentDetails;
type FieldConfig = {
  label: string;
  placeholder: string;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  type?: 'text' | 'password' | 'tel';
  help?: string;
};

const fields: Record<Field, FieldConfig> = {
  upi: {
    label: 'UPI ID or mobile number', placeholder: '9876543210@ybl',
    help: 'Use a handle such as priya@okaxis or 9876543210@ybl, or enter a 10-digit mobile number.',
  },
  cardholder: { label: 'Name on card', placeholder: 'Asha Rao' },
  cardNumber: { label: 'Card number', placeholder: '1234 5678 9012 3456', inputMode: 'numeric' },
  expiry: { label: 'Expiry date', placeholder: 'MM/YY', help: 'Month and year' },
  cvv: { label: 'Security code', placeholder: 'CVV', inputMode: 'numeric', type: 'password', help: '3 or 4 digits' },
  walletMobile: {
    label: 'Wallet mobile number', placeholder: '98765 43210', type: 'tel',
    help: 'Use a 10-digit mobile number. The +91 country code is optional.',
  },
};

const formHeadings: Record<PaymentMethod, string> = {
  upi: 'UPI details',
  card: 'Demo card details',
  razorpay: 'Demo wallet details',
};

function DemoField({ field, value, onChange }: {
  field: Field;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const { label, placeholder, inputMode, type = 'text', help } = fields[field];
  const error = demoPaymentFieldError(field, value);
  const showError = touched && Boolean(error);
  const helpId = id + '-help';
  const errorId = id + '-error';

  return <div className={'demo-payment-field demo-field-' + field}>
    <label htmlFor={id}>{label}</label>
    <input
      ref={input => { input?.setCustomValidity(error || ''); }}
      id={id} type={type} inputMode={inputMode} value={value} placeholder={placeholder}
      autoComplete="off" autoCapitalize={field === 'cardholder' ? 'words' : 'none'} spellCheck={false} required
      aria-invalid={showError || undefined} aria-describedby={showError ? errorId : help ? helpId : undefined}
      onChange={event => onChange(event.target.value)} onBlur={() => setTouched(true)} onInvalid={() => setTouched(true)}
    />
    {showError ? <small id={errorId} className="demo-payment-error">{error}</small> : help && <small id={helpId}>{help}</small>}
  </div>;
}

function DemoFields({ value, disabled, demoDetails, onDemoDetailsChange }: DemoFormProps & {
  value: PaymentMethod; disabled?: boolean;
}) {
  const headingId = useId();
  const [filled, setFilled] = useState(false);
  const activeFields = demoPaymentFields(value);

  function fillSample() {
    const sample = generateDemoPaymentDetails(value);
    const next = { ...demoDetails };
    for (const field of activeFields) next[field] = sample[field];
    onDemoDetailsChange(next);
    setFilled(true);
  }

  return <fieldset className="demo-payment-details" aria-labelledby={headingId} disabled={disabled}>
    <div className="demo-payment-toolbar">
      <h3 id={headingId}>{formHeadings[value]}</h3>
      <button type="button" className="demo-fill-button" onClick={fillSample}>
        <Shuffle size={15} aria-hidden="true" /> Fill sample details
      </button>
    </div>
    <div className="demo-payment-fields">
      {activeFields.map(field => <DemoField key={field} field={field} value={demoDetails[field]} onChange={input => {
        setFilled(false);
        onDemoDetailsChange({ ...demoDetails, [field]: input });
      }} />)}
    </div>
    <span className="demo-payment-feedback" role="status">{filled && 'Sample payment details filled.'}</span>
  </fieldset>;
}

const liveGuidance = {
  upi: {
    Icon: QrCode, title: 'Approve with your UPI app',
    copy: 'Continue to Razorpay to open an available UPI app or scan its payment QR. Approve the payment in your UPI app.',
    note: 'Your UPI PIN stays in your UPI app.',
  },
  card: {
    Icon: CreditCard, title: 'Enter your card details securely',
    copy: 'Continue to Razorpay to enter your card number, expiry date, CVV and cardholder details. Complete bank verification if requested.',
    note: 'StageFront does not receive or store your card number, CVV or bank OTP.',
  },
  razorpay: {
    Icon: Wallet, title: 'More ways to pay',
    copy: 'Razorpay opens with UPI and cards highlighted, plus other payment methods available for this order.',
    note: 'Available methods depend on your bank, device and the payment provider.',
  },
};

export default function PaymentMethodSelector(props: Props) {
  const { value, onChange, disabled = false, providerReady, demo } = props;
  const pickerId = useId();
  const methods = [
    { id: 'upi' as const, title: 'UPI', detail: demo ? 'UPI ID or mobile' : 'UPI apps or scan & pay', Icon: Smartphone },
    { id: 'card' as const, title: 'Credit / debit card', detail: demo ? 'Card number & expiry' : 'Secure card checkout', Icon: CreditCard },
    { id: 'razorpay' as const, title: demo ? 'Mobile wallet' : 'More options', detail: demo ? 'Pay by mobile number' : 'Other Razorpay methods', Icon: Wallet },
  ];
  const { Icon, title, copy, note } = liveGuidance[value];

  return <div className="payment-method-picker">
    <div className="payment-provider-heading">
      <span><ShieldCheck size={17} aria-hidden="true" />{demo ? 'Demo checkout · Use fictional details. No money is charged.' : <>Payments powered by <b>Razorpay</b></>}</span>
    </div>
    <fieldset className="payment-method-fieldset" disabled={disabled}>
      <legend>Choose how to pay</legend>
      <div className="payment-method-grid">{methods.map(method =>
        <label className={'payment-method-choice' + (value === method.id ? ' selected' : '')} key={method.id}>
          <input type="radio" name={pickerId} value={method.id} checked={value === method.id} onChange={() => onChange(method.id)} />
          <method.Icon size={24} aria-hidden="true" />
          <span className="method-title">{method.title}</span>
          <span className="method-description">{method.detail}</span>
        </label>)}</div>
    </fieldset>
    {props.demo
      ? <DemoFields key={value} value={value} disabled={disabled} demoDetails={props.demoDetails} onDemoDetailsChange={props.onDemoDetailsChange} />
      : <div className="payment-method-guidance" role="status">
        <Icon size={27} aria-hidden="true" />
        <div><b>{title}</b><p>{copy}</p><small>{note}</small></div>
      </div>}
    {!demo && !providerReady && <div className="payment-unavailable" role="status">Payments are temporarily unavailable. You can still review the payment methods.</div>}
  </div>;
}
