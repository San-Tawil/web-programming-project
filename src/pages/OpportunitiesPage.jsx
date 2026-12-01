import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import CauseBadge, { causeBorder } from '../components/CauseBadge.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';
import { useDashboardDemo } from '../context/DashboardDemoContext.jsx';

const filters = [
  ['q', 'Search title, description or location', 'search'], ['region', 'Region', 'text'],
  ['cause', 'Cause', 'text'], ['from', 'From date', 'date'], ['to', 'Through date', 'date']
];
const inputClass = 'min-h-11 w-full rounded-md border border-(--line) bg-(--panel) px-3';
const buttonClass = 'min-h-11 rounded-md border border-(--line) px-4 font-semibold';

function CatalogResults({ params, setParams, body, error, retry }) {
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
  const { accountRole } = useDashboardDemo();
  const resource = params.get('type') === 'shifts' ? 'shifts' : 'opportunities';
  const query = new URLSearchParams();
  for (const key of ['q', 'region', 'cause', 'from', 'to', 'page', 'limit']) {
    if (params.has(key)) query.set(key, params.get(key));
  }
  // Translate bookmarked links from main to the public catalog's API parameters.
  if (!query.has('q') && params.get('search')) query.set('q', params.get('search'));
  if (params.get('date')) {
    for (const bound of ['from', 'to']) if (!query.has(bound)) query.set(bound, params.get('date'));
  }
  const result = useCatalogRead(resource + '?' + query);
  function search(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) if (value.trim()) next.set(key, value.trim());
    if (resource === 'shifts') next.set('type', 'shifts');
    setParams(next);
  }
  function switchType(nextType) {
    const next = new URLSearchParams(query);
    next.delete('page');
    next.set('type', nextType);
    setParams(next);
  }
  const shift = params.get('shift');
  return <Container className="py-8">
    <h1>Volunteer opportunities and shifts</h1>
    <div className="flex gap-4">
      {accountRole ? <Link className="underline" to={'/' + accountRole + '/dashboard'}>My dashboard</Link> :
        <><Link className="underline" to="/login">Log in</Link><Link className="underline" to="/register">Sign up</Link></>}
    </div>
    {shift && <p><Link className="underline" to={'/opportunities/' + encodeURIComponent(shift)}>Open selected listing</Link></p>}
    <nav aria-label="Listing type" className="mt-5 flex gap-4">
      {['opportunities', 'shifts'].map(type => <button key={type} type="button" aria-pressed={type === resource}
        className={buttonClass + ' aria-pressed:font-bold aria-pressed:underline'} onClick={() => switchType(type)}>
        {type === 'shifts' ? 'Shifts' : 'Opportunities'}
      </button>)}
    </nav>
    <form key={params.toString()} onSubmit={search} aria-label="Catalog filters" className="my-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {filters.map(([key, label, type]) => <div key={key} className="grid gap-1 font-semibold">
        <label htmlFor={'catalog-' + key}>{label}</label>
        {key === 'region' || key === 'cause' ?
          <select id={'catalog-' + key} className={inputClass} name={key} defaultValue={query.get(key) || ''}>
            <option value="">All {key === 'region' ? 'regions' : 'causes'}</option>
            {[...new Set([query.get(key), ...(result.body?.filters?.[key] || [])])].filter(Boolean).sort().map(value =>
              <option key={value} value={value}>{value}</option>)}
          </select> :
          <input id={'catalog-' + key} className={inputClass} name={key} type={type} defaultValue={query.get(key) || ''} maxLength={200} />}
      </div>)}
      <div className="flex flex-wrap items-end gap-2"><button className={buttonClass}>Apply filters</button>
        <button className={buttonClass} type="reset" onClick={() => setParams(resource === 'shifts' ? { type: resource } : {})}>Clear filters</button></div>
    </form>
    <CatalogResults params={params} setParams={setParams} {...result} />
  </Container>;
}
