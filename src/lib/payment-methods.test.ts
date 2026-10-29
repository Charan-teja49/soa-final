import {describe,expect,it} from 'vitest';
import {checkoutMethodConfig,paymentButtonLabel} from './payment-methods';

describe('Razorpay presentation configuration',()=>{
  it('offers UPI intent and QR inside the provider checkout',()=>{
    const config=checkoutMethodConfig('upi');
    expect(config.display.sequence).toEqual(['block.upi']);
    expect(config.display.blocks.upi?.instruments).toEqual([{method:'upi',flows:['intent','qr']}]);
    expect(config.display.blocks).not.toHaveProperty('card');
    expect(config.display.preferences.show_default_blocks).toBe(false);
  });
  it('limits the card choice to provider-hosted card entry',()=>{
    const config=checkoutMethodConfig('card');
    expect(config.display.sequence).toEqual(['block.card']);
    expect(config.display.blocks.card?.instruments).toEqual([{method:'card'}]);
    expect(config.display.blocks).not.toHaveProperty('upi');
    expect(config.display.preferences.show_default_blocks).toBe(false);
  });
  it('retains default provider options when all methods are requested',()=>{
    const config=checkoutMethodConfig('razorpay');
    expect(config.display.sequence).toEqual(['block.upi','block.card']);
    expect(config.display.preferences.show_default_blocks).toBe(true);
  });
  it.each([['upi','Pay via UPI'],['card','Pay by card'],['razorpay','Pay with Razorpay']] as const)('labels the %s action clearly', (method,label)=>{
    expect(paymentButtonLabel(method)).toBe(label);
  });
  it('rejects unsupported runtime inputs',()=>{
    expect(()=>checkoutMethodConfig('unknown' as any)).toThrow('supported payment method');
    expect(()=>paymentButtonLabel('unknown' as any)).toThrow('supported payment method');
  });
});
