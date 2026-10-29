import {describe,it,expect} from 'vitest';
import {DEFAULT_CITIES,distanceKm,mapUrl,validateVenue,validCoordinates} from './locations';
describe('venue and city handling',()=>{
 it('includes Vijayawada and Guntur',()=>{expect(DEFAULT_CITIES).toContain('Vijayawada');expect(DEFAULT_CITIES).toContain('Guntur')});
 it('accepts custom cities and valid coordinate zero',()=>{expect(()=>validateVenue({city:'Tenali',venue:'Town Hall',address:'Main Road',latitude:0,longitude:0})).not.toThrow();expect(validCoordinates({latitude:0,longitude:0})).toBe(true)});
 it('rejects incomplete and out of range coordinates',()=>{expect(()=>validateVenue({city:'Guntur',venue:'Hall',address:'Road',latitude:17})).toThrow();expect(validCoordinates({latitude:91,longitude:80})).toBe(false)});
 it('computes straight-line distance without pretending to calculate road routes',()=>{expect(distanceKm({latitude:0,longitude:0},{latitude:0,longitude:1})).toBeCloseTo(111.19,1);expect(distanceKm({latitude:16.5,longitude:80.6},{latitude:16.5,longitude:80.6})).toBe(0)});
 it('encodes an arbitrary venue safely and supports directions without sharing user GPS',()=>{const url=new URL(mapUrl({venue:'Hall & Garden',address:'A/B road',city:'Guntur'},true));expect(url.searchParams.get('destination')).toContain('Hall & Garden');expect(url.searchParams.has('origin')).toBe(false);expect(url.hostname).toBe('www.google.com')});
});
