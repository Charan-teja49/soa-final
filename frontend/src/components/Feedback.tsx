import { useState, type FormEvent } from 'react';
import { DEMO_MODE } from '../lib/store';
import { apiRequest } from '../lib/transport';

export default function Feedback({userId}: {userId: string}) {
  const [rating, setRating] = useState('');
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!comment.trim()) { setMessage('Enter feedback before submitting.'); return; }
    const review = {rating: Number(rating), comment: comment.trim()};
    setBusy(true);
    setMessage('');
    try {
      if (DEMO_MODE) localStorage.setItem('stagefront-feedback-' + userId, JSON.stringify(review));
      else await apiRequest('/feedback', {method: 'PUT', body: JSON.stringify(review)});
      setMessage('Thank you. Your rating and feedback have been saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save feedback.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="container page-pad">
    <h1>Rate StageFront</h1>
    <form className="surface form-section filter-stack" onSubmit={submit}>
      <label>Overall rating<select required value={rating} onChange={e => setRating(e.target.value)}>
        <option value="">Choose a rating</option>
        {[1,2,3,4,5].map(value => <option key={value} value={value}>{value} / 5</option>)}
      </select></label>
      <label>Your feedback<textarea required maxLength={2000} rows={5} value={comment} onChange={e => setComment(e.target.value)}/></label>
      <button className="button primary" disabled={busy}>{busy ? 'Saving...' : 'Save feedback'}</button>
      <p role="status">{message}</p>
    </form>
  </main>;
}
