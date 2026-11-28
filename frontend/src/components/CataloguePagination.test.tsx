import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EventList } from '../App';
import { seedEvents } from '../lib/demo-store';
import { events } from '../lib/store';

function TestRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  return <>
    <output id="location">{location.pathname}{location.search}</output>
    <button id="back" onClick={() => navigate(-1)}>Browser back</button>
    <Routes>
      <Route path="/events" element={<EventList city="Hyderabad"/>}/>
      <Route path="/movies" element={<EventList city="Hyderabad" movies/>}/>
      <Route path="/events/:id" element={<h1>Event details</h1>}/>
    </Routes>
  </>;
}

let host: HTMLDivElement;
let root: Root;
const previous = [...events];
const render = async (url: string) => {
  await act(() => root.render(<MemoryRouter initialEntries={[url]}><TestRoutes/></MemoryRouter>));
};
const url = () => host.querySelector('#location')?.textContent;
const titles = () => [...host.querySelectorAll('.event-meta h3')].map(heading => heading.textContent);
const click = async (selector: string) => {
  await act(() => host.querySelector<HTMLElement>(selector)!.click());
};
beforeEach(() => {
  (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  events.splice(0, events.length, ...Array.from({length: 14}, (_, i) => ({
    ...seedEvents[0], id: `event-${i}`, title: `Show ${i}`, price: i + 1,
    date: '2099-12-12', city: 'Hyderabad', category: i === 13 ? 'Movies' : 'Music',
  })));
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  events.splice(0, events.length, ...previous);
});

describe('catalogue navigation', () => {
  it('pages the sorted and filtered list and restores the page when returning from an event', async () => {
    await render('/events?city=Hyderabad&sort=price-high');
    expect(titles()).toEqual(['Show 13','Show 12','Show 11','Show 10','Show 9','Show 8']);
    await click('a[rel=next]');
    expect(url()).toBe('/events?city=Hyderabad&sort=price-high&page=2');
    expect(host.querySelector('[role=status]')?.textContent).toContain('7–12 of 14');
    expect(titles()).toEqual(['Show 7','Show 6','Show 5','Show 4','Show 3','Show 2']);
    await click('.event-meta');
    await click('#back');
    expect(host.querySelector('[aria-current=page]')?.textContent).toBe('2');
    expect(titles()[0]).toBe('Show 7');
  });
  it('clamps stale bookmarks, keeps page numbers out of filters, and resets pagination after filtering', async () => {
    await render('/events?page=999');
    expect(url()).toBe('/events?page=3');
    expect(titles()).toEqual(['Show 12','Show 13']);
    expect(host.querySelector('.active-filters')).toBeNull();
    const category = [...host.querySelectorAll<HTMLSelectElement>('aside select')].find(select => select.parentElement?.textContent?.startsWith('Category'))!;
    await act(() => { category.value = 'Movies'; category.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(url()).toBe('/events?category=Movies');
    expect(titles()).toEqual(['Show 13']);
    expect(host.querySelector('.catalogue-pagination')).toBeNull();
  });
  it('clears empty results on the movies route and preserves sort', async () => {
    await render('/movies?q=nonexistent&page=invalid&sort=price-low');
    expect(url()).toBe('/movies?q=nonexistent&sort=price-low');
    expect(host.textContent).toContain('No screenings found');
    await click('.empty-state button');
    expect(url()).toBe('/movies?sort=price-low');
    expect(titles()).toEqual(['Show 13']);
  });
});
