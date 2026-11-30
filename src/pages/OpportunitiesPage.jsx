import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import CauseBadge, { causeBorder } from '../components/CauseBadge.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';

const filters = [
  ['q', 'Search title, description or location', 'search'], ['region', 'Region', 'text'],
  ['cause', 'Cause', 'text'], ['from', 'From date', 'date'], ['to', 'Through date', 'date']
];
const inputClass = 'min-h-11 w-full rounded-md border border-(--line) bg-(--panel) px-3';
const buttonClass = 'min-h-11 rounded-md border border-(--line) px-4 font-semibold';

function CatalogResults({ params, setParams }) {
  const { body, error, retry } = useCatalogRead('catalog?' + params);
  function changePage(page) {
    const next = new URLSearchParams(params);
    next.set('page', String(page));
    setParams(next);
  }
  if (error) return <div role="alert"><p>{error}</p><button className={buttonClass} onClick={retry}>Retry</button></div>;
  if (!body) return <p role="status">Loading listings…</p>;
  const { data, pagination: { total, page, totalPages } } = body;
  return <>
    <p role="status">{total} {total === 1 ? 'listing' : 'listings'}{totalPages > 0 && ' · Page ' + page + ' of ' + totalPages}</p>
    {data.length === 0 && <p>No listings on this page. Adjust or clear the filters.</p>}
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {data.map(item => <article key={item.id} className={'min-w-0 rounded-xl border border-(--line) border-t-4 bg-(--panel) p-5 ' + causeBorder(item.cause)}>
        <CauseBadge cause={item.cause} />
        <h2 className="mt-3 break-words"><Link className="underline" to={'/' + (item.kind === 'shift' ? 'shifts' : 'opportunities') + '/' + item.id}>{item.title}</Link></h2>
        <p>{item.description}</p><p>{item.location} · {item.region}</p>
        <p>{item.kind === 'shift' ? 'Shift' : 'Opportunity'} · {item.date?.slice(0, 10) || 'Flexible dates'}</p>
        <Link className="underline" to={'/organizations/' + item.organizationId}>{item.organizer || 'View organization'}</Link>
      </article>)}
    </div>
    {(page > 1 || page < totalPages) && <nav className="mt-5 flex gap-3" aria-label="Catalog pages">
      <button className={buttonClass} disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button>
      <button className={buttonClass} disabled={page >= totalPages} onClick={() => changePage(page + 1)}>Next</button>
    </nav>}
  </>;
}

export default function OpportunitiesPage() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams(params);
  query.delete('shift');
  function search(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) if (value.trim()) next.set(key, value.trim());
    setParams(next);
  }
  const shift = params.get('shift');
  return <Container className="py-8">
    <h1>Volunteer opportunities and shifts</h1>
    {shift && <p><Link className="underline" to={'/opportunities/' + encodeURIComponent(shift)}>Open selected listing</Link></p>}
    <form key={params.toString()} onSubmit={search} aria-label="Catalog filters" className="my-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {filters.map(([key, label, type]) => <label key={key} className="grid gap-1 font-semibold">{label}
        <input className={inputClass} name={key} type={type} defaultValue={params.get(key) || ''} maxLength={200} />
      </label>)}
      <div className="flex flex-wrap items-end gap-2"><button className={buttonClass}>Apply filters</button>
        <button className={buttonClass} type="reset" onClick={() => setParams({})}>Clear filters</button></div>
    </form>
    <CatalogResults params={query} setParams={setParams} />
  </Container>;
}
