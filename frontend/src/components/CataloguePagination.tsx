import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const CATALOGUE_PAGE_SIZE = 6;

export function cataloguePage(params: URLSearchParams, count: number) {
  const pages = Math.max(1, Math.ceil(count / CATALOGUE_PAGE_SIZE));
  const requested = params.get('page') || '';
  const page = /^\d+$/.test(requested) ? Math.max(1, Math.min(pages, Number(requested))) : 1;
  return { page, pages, offset: (page - 1) * CATALOGUE_PAGE_SIZE };
}

export function pageSearch(params: URLSearchParams, page: number) {
  const next = new URLSearchParams(params);
  if (page === 1) next.delete('page');
  else next.set('page', String(page));
  return next;
}

type Props = {
  page: number;
  pages: number;
  params: URLSearchParams;
  onPageChange: () => void;
};

export default function CataloguePagination({ page, pages, params, onPageChange }: Props) {
  if (pages <= 1) return null;

  const numbers = [1, page - 1, page, page + 1, pages];
  if (pages <= 5) numbers.push(2, 3, 4);
  const visible = [...new Set(numbers)].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  const toPage = (target: number) => ({ search: pageSearch(params, target).toString() });
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) onPageChange();
  };

  return <nav className="catalogue-pagination" aria-label="Catalogue pages">
    {page > 1
      ? <Link className="page-direction" aria-label="Previous page" rel="prev" to={toPage(page - 1)} onClick={follow}><ChevronLeft/><span>Previous</span></Link>
      : <span className="page-direction unavailable" aria-hidden="true"><ChevronLeft/><span>Previous</span></span>}
    <ol>{visible.map((number, index) => <li key={number}>
      {index > 0 && number - visible[index - 1] > 1 && <span className="page-gap" aria-hidden="true">…</span>}
      {number === page
        ? <span className="page-number current" aria-current="page" aria-label={`Page ${number}`}>{number}</span>
        : <Link className="page-number" aria-label={`Page ${number}`} to={toPage(number)} onClick={follow}>{number}</Link>}
    </li>)}</ol>
    <span className="page-count">Page {page} of {pages}</span>
    {page < pages
      ? <Link className="page-direction" aria-label="Next page" rel="next" to={toPage(page + 1)} onClick={follow}><span>Next</span><ChevronRight/></Link>
      : <span className="page-direction unavailable" aria-hidden="true"><span>Next</span><ChevronRight/></span>}
  </nav>;
}
