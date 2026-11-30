import React from 'react';
import useMediaQuery from '../hooks/useMediaQuery.js';
import { Link, useSearchParams } from 'react-router-dom';
import CauseBadge, { causeBorder } from '../components/CauseBadge.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';
import { useDashboardDemo } from '../context/DashboardDemoContext.jsx';

const filters = [
  ['q', 'Search title, description or location', 'search'], ['region', 'Region', 'text'],
  ['cause', 'Cause', 'text'], ['from', 'From date', 'date'], ['to', 'Through date', 'date']
];
const inputClass = 'min-h-11 w-full min-w-0 rounded-lg border border-(--line) bg-(--panel) px-3 text-(--text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) dark:[color-scheme:dark]';
const buttonClass = 'min-h-11 cursor-pointer rounded-lg border border-(--line) bg-(--panel) px-4 font-semibold text-(--text) transition-colors hover:bg-(--nav-panel) disabled:cursor-not-allowed disabled:opacity-50';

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
        <h2 className="mt-3 break-words text-xl font-bold leading-snug"><Link className="underline" to={'/' + (item.kind === 'shift' ? 'shifts' : 'opportunities') + '/' + item.id}>{item.title}</Link></h2>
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
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [params, setParams] = useSearchParams();
  const { accountRole } = useDashboardDemo();
  const query = new URLSearchParams();
  for (const key of ['q', 'region', 'cause', 'from', 'to', 'page', 'limit']) {
    if (params.has(key)) query.set(key, params.get(key));
  }
  // Translate bookmarked links from main to the public catalog's API parameters.
  if (!query.has('q') && params.get('search')) query.set('q', params.get('search'));
  if (params.get('date')) {
    for (const bound of ['from', 'to']) if (!query.has(bound)) query.set(bound, params.get('date'));
  }
  const result = useCatalogRead('catalog?' + query);
  function search(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) if (value.trim()) next.set(key, value.trim());
    setParams(next);
  }
  const shift = params.get('shift');
  return <div className="mx-auto w-full max-w-[90rem] px-4 py-8 sm:px-6 lg:px-8">
    <h1 className="mb-4 max-w-4xl font-display text-3xl font-bold sm:text-4xl">Find your next opportunity</h1>
    <div className="flex gap-4">
      {accountRole ? <Link className="underline" to={'/' + accountRole + '/dashboard'}>My dashboard</Link> :
        <><Link className="underline" to="/login">Log in</Link><Link className="underline" to="/register">Sign up</Link></>}
    </div>
    {shift && <p><Link className="underline" to={'/opportunities/' + encodeURIComponent(shift)}>Open selected listing</Link></p>}
    <div className="mt-8 grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
    <aside className="border-b border-(--line) pb-6 lg:sticky lg:top-24 lg:border-b-0 lg:border-r lg:pr-6">
    <details open={desktop}>
    <summary className="min-h-11 cursor-pointer py-3 font-semibold lg:hidden">Filter opportunities</summary>
    <h2 className="mb-4 hidden font-display text-lg font-bold lg:block">Filter opportunities</h2>
    <form key={params.toString()} onSubmit={search} aria-label="Catalog filters" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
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
      <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-1"><button className={buttonClass}>Apply filters</button>
        <button className={buttonClass} type="reset" onClick={() => setParams({})}>Clear filters</button></div>
    </form>
    </details>
    </aside>
    <section aria-label="Opportunity results" className="min-w-0"><CatalogResults params={query} setParams={setParams} {...result} /></section>
    </div>
  </div>;
}
