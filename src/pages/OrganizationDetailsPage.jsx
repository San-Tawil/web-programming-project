import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';

const actionClass = 'inline-flex min-h-11 items-center font-semibold underline disabled:opacity-50';

function webUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function PublishedListings({ id, resource, title }) {
  const [page, setPage] = useState(1);
  const { body, error, retry } = useCatalogRead('organizations/' + id + '/' + resource + '?page=' + page);
  return <section aria-labelledby={resource} className="mt-6 border-t border-(--line) pt-4">
    <h2 id={resource} className="font-display text-2xl font-bold">{title}</h2>
    {error && <div role="alert"><p>{error}</p><button className={actionClass} onClick={retry}>Retry {resource}</button></div>}
    {!body && !error && <p role="status">Loading {resource}…</p>}
    {body && <>
      {body.data.length ? <ul className="grid gap-3 sm:grid-cols-2">
        {body.data.map(item => <li key={item.id} className="min-w-0 rounded-xl border border-(--line) bg-(--panel) p-4">
          <Link className={actionClass + ' break-words'} to={'/' + resource + '/' + item.id}>{item.title}</Link>
          <p>{[item.cause, item.location, item.date?.slice(0, 10)].filter(Boolean).join(' · ')}</p>
        </li>)}
      </ul> : <p>No published {resource} on this page.</p>}
      {(page > 1 || body.pagination.totalPages > 1) && <nav aria-label={title + ' pages'} className="flex items-center gap-4">
        <button className={actionClass} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span role="status">Page {page} of {body.pagination.totalPages}</span>
        <button className={actionClass} disabled={page >= body.pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>}
  </section>;
}

export default function OrganizationDetailsPage() {
  const { id } = useParams();
  const pathId = encodeURIComponent(id);
  const { body, error, status, retry } = useCatalogRead('organizations/' + pathId);
  const profile = body?.data;
  const website = webUrl(profile?.website);
  const logo = webUrl(profile?.logoUrl);
  const missing = status === 404 || status === 400;
  return <Container className="py-8 md:py-12">
    <Link to="/opportunities" className={actionClass}>← Back to opportunities</Link>
    {error && <div role="alert">
      <h1>{missing ? 'Organization not found' : 'Unable to load organization'}</h1>
      <p>{missing ? 'Check the organization link or browse the catalog for another team.' : error}</p>
      {!missing && <button className={actionClass} onClick={retry}>Retry profile</button>}
    </div>}
    {!profile && !error && <p role="status">Loading organization…</p>}
    {profile && <>
      <header className="mt-4 border-b border-(--line) pb-6">
        {logo && <img src={logo} alt="" className="mb-4 h-20 w-20 object-contain" />}
        <h1 className="break-words font-display text-4xl font-bold">{profile.name}</h1>
        {profile.description && <p className="max-w-2xl">{profile.description}</p>}
        <dl className="grid gap-3 text-sm sm:grid-cols-2 [&_dt]:font-semibold [&_dd]:m-0 [&_dd]:break-words">
          {profile.location && <div><dt>Location</dt><dd>{profile.location}</dd></div>}
          {profile.publicEmail && <div><dt>Email</dt><dd><a className={actionClass} href={'mailto:' + profile.publicEmail}>{profile.publicEmail}</a></dd></div>}
          {profile.publicPhone && <div><dt>Phone</dt><dd><a className={actionClass} href={'tel:' + profile.publicPhone}>{profile.publicPhone}</a></dd></div>}
          {website && <div><dt>Website</dt><dd><a className={actionClass} href={website}>Visit organization website</a></dd></div>}
        </dl>
      </header>
      <PublishedListings key={id + '/opportunities'} id={pathId} resource="opportunities" title="Published opportunities" />
      <PublishedListings key={id + '/shifts'} id={pathId} resource="shifts" title="Published shifts" />
    </>}
  </Container>;
}
