// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {confirmHold,createHold,createZoneHold,getEventReviews,getZones,resetDemo,saveEventReview,setDemoUser} from './demo-store';

describe('verified event and movie reviews',()=>{
  beforeEach(()=>{
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-26T12:00:00Z'));
    resetDemo();
    setDemoUser('Arjun Rao','arjun@example.test');
  });
  afterEach(()=>vi.useRealTimers());

  it('requires a confirmed ticket, then saves and updates one review per user and event',async()=>{
    expect(getEventReviews('movie-paper-moon').eligible).toBe(false);
    expect(()=>saveEventReview('movie-paper-moon',5,'Great screening')).toThrow(/confirmed ticket/);
    const hold=await createHold('movie-paper-moon',['A1']);
    await confirmHold(hold.id);
    const first=saveEventReview('movie-paper-moon',4,'Great screening');
    expect(first).toMatchObject({reviewCount:1,averageRating:4,eligible:true,myReview:{rating:4,comment:'Great screening'}});
    const updated=saveEventReview('movie-paper-moon',5,'Loved the film');
    expect(updated).toMatchObject({reviewCount:1,averageRating:5,myReview:{rating:5,comment:'Loved the film'}});
  });

  it('removes a review from published ratings if its booking is cancelled',async()=>{
    const hold=await createZoneHold('afterglow',[{zoneId:getZones('afterglow')[0].id,quantity:1}]);
    const booking=await confirmHold(hold.id);
    saveEventReview('afterglow',3,'Good show');
    expect(getEventReviews('afterglow').reviewCount).toBe(1);
    const {cancelBooking}=await import('./demo-store');
    cancelBooking(booking.id);
    expect(getEventReviews('afterglow')).toMatchObject({reviewCount:0,averageRating:0,eligible:false});
  });
});
