// @vitest-environment jsdom
import {eventStart} from './event-lifecycle';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calculatePrice, cancelBooking, confirmHold, createHold, getBookings, getHold, getSeats,
  HOLD_DURATION_MS, resetDemo, setDemoUser, updateProfile, logout, getHoldById, canCancelBooking, saveEvent, events,
} from './demo-store';

describe('explicit browser demo booking workflow', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-26T12:00:00Z'));
    resetDemo();
    setDemoUser('Arjun Rao', 'arjun@example.test');
  });
  afterEach(() => { vi.useRealTimers(); });

  it('creates an atomic hold and rejects another demo user on the same seat', async () => {
    const hold = await createHold('movie-paper-moon', ['A1', 'A2']);
    expect(hold.seatIds).toEqual(['A1', 'A2']);
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A1')?.status).toBe('mine');
    setDemoUser('Maya Shah', 'maya@example.test');
    await expect(createHold('movie-paper-moon', ['A1'])).rejects.toThrow(/reserved|unavailable/);
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A1')?.status).toBe('held');
  });

  it('fails the complete multi-seat hold when one requested seat is unavailable', async () => {
    await expect(createHold('movie-paper-moon', ['A1', 'A4'])).rejects.toThrow(/A4/);
    expect(getHold('movie-paper-moon')).toBeUndefined();
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A1')?.status).toBe('available');
  });

  it('confirms once and returns the same booking for duplicate confirmation', async () => {
    const hold = await createHold('movie-paper-moon', ['A1']);
    const first = await confirmHold(hold.id, { name: 'Arjun Rao' });
    const retry = await confirmHold(hold.id);
    expect(retry.id).toBe(first.id);
    expect(getBookings()).toHaveLength(1);
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A1')?.status).toBe('sold');
    const seat = getSeats('movie-paper-moon').find(seat => seat.id === 'A1')!;
    expect(first.total).toBe(calculatePrice(seat.price).total);
  });

  it('rejects expired confirmation and releases the seat', async () => {
    const hold = await createHold('movie-paper-moon', ['A1']);
    vi.setSystemTime(Date.now() + HOLD_DURATION_MS + 1);
    await expect(confirmHold(hold.id)).rejects.toThrow(/expired/);
    expect(getHold('movie-paper-moon')).toBeUndefined();
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A1')?.status).toBe('available');
  });

  it('preserves a valid hold when replacement selection fails', async () => {
    const original = await createHold('movie-paper-moon', ['A1']);
    await expect(createHold('movie-paper-moon', ['A2', 'A4'])).rejects.toThrow(/A4/);
    expect(getHold('movie-paper-moon')?.id).toBe(original.id);
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A2')?.status).toBe('available');
  });

  it('cancels an eligible booking idempotently and releases inventory', async () => {
    const hold = await createHold('movie-paper-moon', ['A1']);
    const booking = await confirmHold(hold.id);
    expect(cancelBooking(booking.id).status).toBe('CANCELLED');
    expect(cancelBooking(booking.id).status).toBe('CANCELLED');
    expect(getSeats('movie-paper-moon').find(seat => seat.id === 'A1')?.status).toBe('available');
    expect(getBookings()).toHaveLength(1);
  });

  it('enforces booking ownership and maximum seat count', async () => {
    const hold = await createHold('movie-paper-moon', ['A1']);
    setDemoUser('Maya Shah', 'maya@example.test');
    await expect(confirmHold(hold.id)).rejects.toThrow();
    await expect(createHold('movie-paper-moon', ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'])).rejects.toThrow(/6/);
    expect(getBookings()).toHaveLength(0);
  });

  it('finds the requested hold when one user holds seats at different events', async () => {
    const first = await createHold('movie-paper-moon', ['A1']);
    const second = await createHold('movie-river-of-stars', ['A1']);
    expect(getHoldById(second.id)?.eventId).toBe('movie-river-of-stars');
    expect(getHoldById(first.id)?.eventId).toBe('movie-paper-moon');
  });

  it('keeps bookings and active holds accessible after editing profile email and signing in again', async () => {
    const held = await createHold('movie-paper-moon', ['A1']);
    const booking = await confirmHold(held.id);
    const active = await createHold('movie-river-of-stars', ['A1']);
    updateProfile('Arjun Updated', 'new-arjun@example.test');
    expect(getBookings()[0]?.id).toBe(booking.id);
    expect(getHoldById(active.id)?.eventId).toBe('movie-river-of-stars');
    logout();
    setDemoUser('Arjun Updated', 'new-arjun@example.test');
    expect(getBookings()[0]?.id).toBe(booking.id);
    expect(getHoldById(active.id)).toBeDefined();
  });

  it.each([[48,1],[47.99,.75],[24,.75],[23.99,.5],[4,.5],[3.99,0]])('prices cancellations %s hours before start and releases the seat', async (hours,rate)=>{
    const hold=await createHold('movie-paper-moon',['A1']);
    const booking=await confirmHold(hold.id);
    const event=events.find(item=>item.id===booking.eventId)!;
    vi.setSystemTime(eventStart(event)-hours*3600000);
    const cancelled=cancelBooking(booking.id);
    expect(cancelled.refundAmount).toBe(booking.subtotal!*rate);
    expect(getSeats(event.id).find(seat=>seat.id==='A1')?.status).toBe('available');
    expect(cancelBooking(booking.id).refundAmount).toBe(cancelled.refundAmount);
  });

  it('handles ISO event dates and closes cancellation at performance start', async () => {
    setDemoUser('Admin', 'admin@example.test', 'ADMIN');
    const event = events.find(event => event.id === 'movie-paper-moon')!;
    saveEvent({ ...event, date: '2026-11-14T18:00:00+05:30', time: '6:00 PM' });
    const held = await createHold('movie-paper-moon', ['A1']);
    const booking = await confirmHold(held.id);
    expect(canCancelBooking(booking)).toBe(true);
    vi.setSystemTime(new Date('2026-11-14T12:30:00Z'));
    expect(canCancelBooking(booking)).toBe(false);
    expect(() => cancelBooking(booking.id)).toThrow(/already started/);
  });
});
