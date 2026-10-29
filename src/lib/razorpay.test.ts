import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({apiRequest:vi.fn(),refreshBooking:vi.fn(),normalizeBooking:vi.fn()}));
vi.mock('./transport',()=>({apiRequest:mocks.apiRequest}));
vi.mock('./store',()=>({refreshBooking:mocks.refreshBooking,normalizeBooking:mocks.normalizeBooking}));

const order={orderId:'order_from_server',keyId:'rzp_test_fixture',amount:95100,currency:'INR',mode:'test'};
const callback={razorpay_order_id:order.orderId,razorpay_payment_id:'pay_verified',razorpay_signature:'signed-provider-result'};
const confirmed={paymentStatus:'CAPTURED',booking:{id:'booking-1',event_id:'guntur-arts',status:'CONFIRMED',total:951}};
type CheckoutInstance={options:Record<string,any>;handlers:Map<string,(value:any)=>void>;open:ReturnType<typeof vi.fn>};
let instances:CheckoutInstance[]=[];
function mockCheckout(){
  window.Razorpay=class {
    options:Record<string,any>;handlers=new Map<string,(value:any)=>void>();open=vi.fn();
    constructor(options:Record<string,unknown>){this.options=options;instances.push(this)}
    on(name:string,handler:(value:any)=>void){this.handlers.set(name,handler)}
  };
}
async function opened(){await vi.waitFor(()=>expect(instances).toHaveLength(1));return instances[0]}

beforeEach(()=>{
  vi.resetModules();instances=[];delete window.Razorpay;
  mocks.apiRequest.mockReset();mocks.refreshBooking.mockReset();mocks.normalizeBooking.mockReset();
  mocks.apiRequest.mockImplementation(async(path:string)=>path==='/payments/orders'?order:confirmed);
  mocks.refreshBooking.mockResolvedValue(confirmed.booking);
  mocks.normalizeBooking.mockImplementation(booking=>({...booking,ticketCode:'issued-by-server'}));
  localStorage.clear();sessionStorage.clear();
});
afterEach(()=>{delete window.Razorpay;document.querySelectorAll('script[src="https://checkout.razorpay.com/v1/checkout.js"]').forEach(script=>script.remove());vi.useRealTimers()});

describe('secure Razorpay method handoff',()=>{
  it.each([
    ['upi','block.upi','upi'],
    ['card','block.card','card'],
  ] as const)('opens the selected %s method using the server order and amount',async(method,block,instrument)=>{
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    const payment=payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test',amount:1,cardNumber:'4111111111111111',cvv:'123',upiPin:'1234'} as any,method);
    const checkout=await opened();
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(1,'/payments/orders',{method:'POST',body:JSON.stringify({bookingId:'booking-1'})});
    expect(checkout.options).toMatchObject({amount:95100,currency:'INR',order_id:'order_from_server',key:'rzp_test_fixture'});
    expect(checkout.options.config.display.sequence).toEqual([block]);
    expect(checkout.options.config.display.blocks[method].instruments[0].method).toBe(instrument);
    expect(checkout.options.config.display.preferences.show_default_blocks).toBe(false);
    expect(checkout.options.prefill).toEqual({name:'Arjun',email:'arjun@example.test'});
    expect(checkout.open).toHaveBeenCalledOnce();
    checkout.options.handler(callback);
    const booking=await payment;
    expect(booking.ticketCode).toBe('issued-by-server');
    expect(mocks.apiRequest).toHaveBeenCalledWith('/payments/verify',{method:'POST',body:JSON.stringify({bookingId:'booking-1',orderId:order.orderId,paymentId:callback.razorpay_payment_id,signature:callback.razorpay_signature})});
    expect(JSON.stringify(mocks.apiRequest.mock.calls)).not.toContain('4111111111111111');
    expect(localStorage.length).toBe(0);expect(sessionStorage.length).toBe(0);
  });

  it('leaves all enabled provider methods available for the Razorpay choice',async()=>{
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    const payment=payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test'},'razorpay');
    const checkout=await opened();
    expect(checkout.options.config.display.sequence).toEqual(['block.upi','block.card']);
    expect(checkout.options.config.display.preferences.show_default_blocks).toBe(true);
    checkout.options.handler(callback);await payment;
  });

  it('rejects an invalid method before creating an order or checkout',async()=>{
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    await expect(payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test'},'untrusted-method' as any)).rejects.toThrow('supported payment method');
    expect(mocks.apiRequest).not.toHaveBeenCalled();expect(instances).toHaveLength(0);
  });

  it('waits for backend verification before returning a ticket',async()=>{
    let finishVerification!:(value:unknown)=>void;
    mocks.apiRequest.mockImplementation((path:string)=>path==='/payments/orders'?Promise.resolve(order):new Promise(resolve=>{finishVerification=resolve}));
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    const payment=payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test'},'card');
    const checkout=await opened();checkout.options.handler(callback);
    await vi.waitFor(()=>expect(mocks.apiRequest).toHaveBeenCalledTimes(2));
    expect(mocks.refreshBooking).not.toHaveBeenCalled();expect(mocks.normalizeBooking).not.toHaveBeenCalled();
    finishVerification(confirmed);await payment;
    expect(mocks.refreshBooking).toHaveBeenCalledWith('booking-1');expect(mocks.normalizeBooking).toHaveBeenCalledWith(confirmed.booking);
  });

  it('allows a failed in-modal attempt to retry successfully without another order',async()=>{
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    const payment=payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test'},'upi');
    const failed=vi.fn();const observed=payment.catch(error=>{failed(error);throw error});
    const checkout=await opened();checkout.handlers.get('payment.failed')?.({error:{description:'Attempt failed'}});
    await Promise.resolve();expect(failed).not.toHaveBeenCalled();expect(mocks.apiRequest).toHaveBeenCalledTimes(1);
    checkout.options.handler(callback);checkout.options.handler(callback);checkout.options.modal.ondismiss();
    await observed;
    expect(mocks.apiRequest.mock.calls.filter(([path])=>path==='/payments/orders')).toHaveLength(1);
    expect(mocks.apiRequest.mock.calls.filter(([path])=>path==='/payments/verify')).toHaveLength(1);
  });

  it.each([false,true])('dismissal after failure=%s does not verify or confirm a booking',async(failedAttempt)=>{
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    const payment=payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test'},'card');
    const rejection=expect(payment).rejects.toThrow(failedAttempt?'last payment attempt failed':'Checkout was closed');
    const checkout=await opened();if(failedAttempt)checkout.handlers.get('payment.failed')?.({});checkout.options.modal.ondismiss();await rejection;
    expect(mocks.apiRequest.mock.calls.map(([path])=>path)).toEqual(['/payments/orders']);
    expect(mocks.refreshBooking).not.toHaveBeenCalled();expect(mocks.normalizeBooking).not.toHaveBeenCalled();
  });

  it('does not return a ticket when the server says the paid booking needs refund',async()=>{
    mocks.apiRequest.mockImplementation(async(path:string)=>path==='/payments/orders'?order:{paymentStatus:'REFUND_REQUIRED',booking:{...confirmed.booking,status:'EXPIRED'}});
    mockCheckout();const {payWithRazorpay}=await import('./razorpay');
    const payment=payWithRazorpay('booking-1',{name:'Arjun',email:'arjun@example.test'},'upi');
    const rejection=expect(payment).rejects.toThrow('do not pay again');const checkout=await opened();checkout.options.handler(callback);await rejection;
    expect(mocks.refreshBooking).toHaveBeenCalledWith('booking-1');expect(mocks.normalizeBooking).not.toHaveBeenCalled();
  });
});

describe('provider script recovery',()=>{
  it('recovers after script load completes without initializing Razorpay',async()=>{
    const {loadCheckout}=await import('./razorpay');const first=loadCheckout();const rejection=expect(first).rejects.toThrow('could not initialize');
    const firstScript=document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]')!;
    firstScript.dispatchEvent(new Event('load'));await rejection;expect(firstScript.isConnected).toBe(false);
    const retry=loadCheckout();const secondScript=document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]')!;
    expect(secondScript).not.toBe(firstScript);mockCheckout();secondScript.dispatchEvent(new Event('load'));await expect(retry).resolves.toBeUndefined();
  });

  it('bounds script loading and allows another attempt after a timeout',async()=>{
    vi.useFakeTimers();const {loadCheckout}=await import('./razorpay');const pending=loadCheckout();const rejection=expect(pending).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(20000);await rejection;
    expect(document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')).toBeNull();
    const retry=loadCheckout();mockCheckout();document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')!.dispatchEvent(new Event('load'));await expect(retry).resolves.toBeUndefined();
  });
});
