import {useEffect, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {Star} from 'lucide-react';
import {getEventReviews, getUser, saveEventReview, type EventReviews as EventReviewsData} from '../lib/store';
import './event-reviews.css';

export default function EventReviews({eventId}:{eventId:string}) {
  const [data,setData]=useState<EventReviewsData>();
  const [rating,setRating]=useState(0);
  const [comment,setComment]=useState('');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    let active=true;
    setData(undefined);setError('');
    getEventReviews(eventId).then(result=>{
      if(!active)return;
      setData(result);setRating(result.myReview?.rating||0);setComment(result.myReview?.comment||'');
    }).catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Unable to load event reviews.')});
    return()=>{active=false};
  },[eventId]);

  async function submit(event:FormEvent) {
    event.preventDefault();setMessage('');setError('');
    if(!rating){setError('Choose a rating from 1 to 5.');return}
    setBusy(true);
    try {const result=await saveEventReview(eventId,rating,comment);setData(result);setMessage('Your rating and feedback have been saved.')}
    catch(reason){setError(reason instanceof Error?reason.message:'Unable to save your review.')}
    finally{setBusy(false)}
  }

  return <section className="event-reviews" aria-labelledby="event-reviews-title">
    <div className="event-reviews-heading">
      <div><span className="eyebrow purple">FROM THE CROWD</span><h2 id="event-reviews-title">Ratings &amp; reviews</h2></div>
      {data&&<div className="event-review-summary"><strong>{data.averageRating.toFixed(1)}</strong><span>{data.reviewCount?`${data.reviewCount} ${data.reviewCount===1?'review':'reviews'}`:'No reviews yet'}</span></div>}
    </div>
    {error&&<p className="event-review-message" role="alert">{error}</p>}
    {!data&&!error&&<p className="muted" role="status">Loading event reviews…</p>}
    {data&&getUser()&&data.eligible&&<form className="event-review-form surface" onSubmit={submit}>
      <h3>{data.myReview?'Update your review':'You have a confirmed ticket'}</h3>
      <fieldset disabled={busy}>
        <legend>Your rating</legend>
        <div className="event-review-stars">{[1,2,3,4,5].map(value=><button type="button" key={value} aria-label={`${value} out of 5 stars`} aria-pressed={rating===value} onClick={()=>setRating(value)}><Star size={22} fill={value<=rating?'currentColor':'none'}/></button>)}</div>
      </fieldset>
      <label>Your feedback<textarea required minLength={1} maxLength={2000} rows={4} value={comment} onChange={event=>setComment(event.target.value)} placeholder="What should other guests know?"/></label>
      <button className="button primary" disabled={busy}>{busy?'Saving…':data.myReview?'Update review':'Submit review'}</button>
      {message&&<p className="event-review-message" role="status">{message}</p>}
    </form>}
    {data&&!getUser()&&<p className="muted">Sign in and book a ticket to leave a verified review. <Link to={`/login?returnTo=${encodeURIComponent(`/events/${eventId}`)}`}>Sign in</Link></p>}
    {data&&getUser()&&!data.eligible&&<p className="muted">Only customers with a confirmed ticket can rate and review this event.</p>}
    {data&&<div className="event-review-list">{data.reviews.map((review,index)=><article className="event-review-card surface" key={`${eventId}-${review.updatedAt}-${index}`}>
      <div><span className="event-review-stars" aria-label={`${review.rating} out of 5 stars`}>{[1,2,3,4,5].map(value=><Star key={value} size={15} fill={value<=review.rating?'currentColor':'none'}/>)}</span><small>Verified ticket holder</small></div>
      <p>{review.comment}</p>
    </article>)}</div>}
  </section>;
}
