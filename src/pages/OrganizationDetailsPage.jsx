import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';
import { isValidWebsite } from '../data/profileValidation.js';

function OrganizationFeed({ id, kind }) {
  const [params, setParams] = useSearchParams();
  const page = params.get(kind + 'Page') || '1';
  const { body, error, retry } = useCatalogRead(`organizations/${id}/${kind}?page=${encodeURIComponent(page)}&limit=6`);
  if (error) return <div role="alert"><p>{error}</p><button className="min-h-11 underline" onClick={retry}>Retry listings</button></div>;
  if (!body) return <p role="status">Loading listings…</p>;
  const move = value => { const next = new URLSearchParams(params); next.set(kind + 'Page', String(value)); setParams(next); };
  return <section className="mt-8" aria-label={kind}>
    <h2 className="font-display text-2xl font-bold">{kind === 'shifts' ? 'Scheduled shifts' : 'Opportunities'}</h2>
    {!body.data.length && <p>No published {kind} yet.</p>}
    <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {body.data.map(item => <li key={item.id} className="rounded-xl border border-(--line) bg-(--panel) p-5">
        <h3 className="font-semibold"><Link className="underline" to={`/${kind}/${item.id}`}>{item.title}</Link></h3>
        <p>{item.description}</p><p className="text-sm text-(--muted)">{item.location}{item.date ? ` · ${item.date.slice(0, 10)}` : ''}</p>
      </li>)}
    </ul>
    {body.pagination.totalPages > 1 && <nav className="flex gap-4" aria-label={`${kind} pages`}>
      <button className="min-h-11 underline disabled:opacity-50" disabled={body.pagination.page <= 1} onClick={() => move(body.pagination.page - 1)}>Previous</button>
      <span className="py-3">Page {body.pagination.page} of {body.pagination.totalPages}</span>
      <button className="min-h-11 underline disabled:opacity-50" disabled={body.pagination.page >= body.pagination.totalPages} onClick={() => move(body.pagination.page + 1)}>Next</button>
    </nav>}
  </section>;
}

export default function OrganizationDetailsPage() {
  const { id } = useParams();
  const { body, error, status, retry } = useCatalogRead(`organizations/${encodeURIComponent(id)}`);
  const profile = body?.data;
  return <Container className="py-8 md:py-12">
    <Link to="/opportunities" className="inline-flex min-h-11 items-center font-semibold underline">← Back to opportunities</Link>
    {error ? <div role="alert"><h1>{status === 404 ? 'Organization not found' : 'Organization unavailable'}</h1><p>{error}</p>{status !== 404 && <button className="min-h-11 underline" onClick={retry}>Retry</button>}</div>
      : !profile ? <p role="status">Loading organization…</p> : <>
        <header className="border-b border-(--line) py-6">
          <h1 className="break-words font-display text-4xl font-bold">{profile.name}</h1>
          {profile.description && <p className="max-w-2xl">{profile.description}</p>}
          <dl className="grid gap-3 text-sm sm:grid-cols-2 [&_dt]:font-semibold [&_dd]:m-0 [&_dd]:break-words">
            {profile.location && <div><dt>Location</dt><dd>{profile.location}</dd></div>}
            {profile.publicPhone && <div><dt>Public phone</dt><dd>{profile.publicPhone}</dd></div>}
            {profile.publicEmail && <div><dt>Public email</dt><dd>{profile.publicEmail}</dd></div>}
            {isValidWebsite(profile.website || '') && <div><dt>Website</dt><dd><a className="underline" href={profile.website} target="_blank" rel="noreferrer">Visit website ↗</a></dd></div>}
          </dl>
        </header>
        <OrganizationFeed id={profile.id} kind="opportunities" /><OrganizationFeed id={profile.id} kind="shifts" />
      </>}
  </Container>;
}
