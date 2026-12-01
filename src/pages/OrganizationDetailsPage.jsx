
import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useDashboard } from '../context/DashboardContext.jsx';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  MapPin,
  CalendarDays,
  HandHeart,
  Mail,
  Phone,
  Globe
} from 'lucide-react';
import Container from '../components/Container.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';

const actionClass='inline-flex min-h-11 items-center gap-2 font-semibold text-(--primary) hover:opacity-80 disabled:opacity-50';

function webUrl(value) {
  if (!value) return null;

  try {
    const url=new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(value) {
  if (!value) return '';

  const date=new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function categoryColor(cause) {
  switch (cause?.toLowerCase()) {
    case 'environment':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300';

    case 'education':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300';

    case 'food support':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';

    case 'health':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300';

    default:
      return 'bg-aid-primary/10 text-(--primary)';
  }
}

function PublishedListings({ id, resource, title }) {
  const [page, setPage]=useState(1);

  const { body, error, retry }=useCatalogRead(
    'organizations/' + id + '/' + resource + '?page=' + page
  );

  const SectionIcon=resource === 'opportunities'
    ? HandHeart
    : CalendarDays;

  return (
    <section aria-labelledby={resource} className="mt-10">

      {/* Section heading */}
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
          <SectionIcon size={23} />
        </div>

        <h2
          id={resource}
          className="m-0 font-display text-2xl font-bold"
        >
          {title}
        </h2>

        <div className="ml-2 h-px flex-1 bg-(--line)" />
      </div>

      {error && (
        <div role="alert">
          <p>{error}</p>
          <button className={actionClass} onClick={retry}>
            Retry {resource}
          </button>
        </div>
      )}

      {!body && !error && (
        <p role="status" className="text-(--muted)">
          Loading {resource}…
        </p>
      )}

      {body && (
        <>
          {body.data.length ? (
            <ul
              className={`m-0 grid list-none gap-5 p-0 ${
                body.data.length > 1 ? 'sm:grid-cols-2' : ''
              }`}
            >
              {body.data.map(item => (
                <li key={item.id} className="min-w-0">
                  <Link
                    to={'/' + resource + '/' + item.id}
                    className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-(--line) bg-(--panel) p-6 no-underline transition-all duration-300 hover:-translate-y-1 hover:border-(--primary) hover:shadow-lg"
                  >

                    {/* Card accent */}
                    <div className="absolute inset-y-0 left-0 w-1 bg-aid-primary/60 transition-colors group-hover:bg-aid-primary" />

                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        {item.cause && (
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${categoryColor(item.cause)}`}
                          >
                            {item.cause}
                          </span>
                        )}

                        <h3 className="mb-0 mt-3 break-words font-display text-xl font-bold text-(--text)">
                          {item.title}
                        </h3>
                      </div>

                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
                        <SectionIcon size={21} />
                      </div>
                    </div>

                    {/* Listing information */}
                    <div className="mb-5 mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-(--muted)">
                      {item.location && (
                        <span className="flex items-center gap-2">
                          <MapPin size={16} />
                          {item.location}
                        </span>
                      )}

                      {item.date && (
                        <span className="flex items-center gap-2">
                          <CalendarDays size={16} />
                          {formatDate(item.date)}
                        </span>
                      )}
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-(--line) pt-4 text-sm font-semibold text-(--primary)">
                      View details

                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-aid-primary/10 transition-all group-hover:bg-aid-primary group-hover:text-white">
                        <ArrowRight size={17} />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-(--line) bg-(--panel) p-8 text-center text-(--muted)">
              <SectionIcon
                size={30}
                className="mx-auto mb-3 opacity-60"
              />

              <p className="m-0">
                No published {resource} on this page.
              </p>
            </div>
          )}

          {/* Pagination */}
          {(page > 1 || body.pagination.totalPages > 1) && (
            <nav
              aria-label={title + ' pages'}
              className="mt-5 flex items-center justify-center gap-4"
            >
              <button
                className={actionClass}
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>

              <span role="status">
                Page {page} of {body.pagination.totalPages}
              </span>

              <button
                className={actionClass}
                disabled={page >= body.pagination.totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export default function OrganizationDetailsPage() {
  const { id }=useParams();
  const [searchParams]=useSearchParams();
  const { accountRole }=useDashboard();
  const fromDashboard=searchParams.get('from') === 'dashboard' && Boolean(accountRole);
  const backPath=fromDashboard ? `/${accountRole}/dashboard` : '/opportunities';
  const pathId=encodeURIComponent(id);

  const { body, error, status, retry }=useCatalogRead(
    'organizations/' + pathId
  );

  const profile=body?.data;
  const website=webUrl(profile?.website);
  const logo=webUrl(profile?.logoUrl);
  const missing=status === 404 || status === 400;

  return (
    <Container className="py-6 md:py-8">

      <Link to={backPath} className={actionClass}>
        <ArrowLeft size={18} />
        {fromDashboard ? 'Back to dashboard' : 'Back to opportunities'}
      </Link>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-(--line) bg-(--panel) p-6"
        >
          <h1 className="text-2xl font-bold">
            {missing
              ? 'Organization not found'
              : 'Unable to load organization'}
          </h1>

          <p className="mt-2 text-(--muted)">
            {missing
              ? 'Check the organization link or browse the catalog for another team.'
              : error}
          </p>

          {!missing && (
            <button className={actionClass} onClick={retry}>
              Retry profile
            </button>
          )}
        </div>
      )}

      {!profile && !error && (
        <p role="status" className="mt-6 text-(--muted)">
          Loading organization…
        </p>
      )}

      {profile && (
        <>
          {/* Organization header */}
          <header className="relative isolate mt-4 overflow-hidden rounded-3xl bg-linear-to-br from-aid-footer to-aid-primary p-7 text-white shadow-md md:p-10">

            {/* Decorative background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
            >
              <div className="absolute -right-20 -top-36 h-96 w-96 rounded-full border border-white/15" />

              <div className="absolute -right-10 -top-24 h-80 w-80 rounded-full border border-white/15" />

              <div className="absolute right-0 -top-12 h-64 w-64 rounded-full border border-white/15" />

              <div className="absolute -bottom-28 right-32 h-56 w-56 rounded-full bg-white/5" />

              <HandHeart
                size={150}
                strokeWidth={0.8}
                className="absolute right-12 top-1/2 hidden -translate-y-1/2 rotate-[-12deg] text-white/10 md:block"
              />
            </div>

            {/* Organization information */}
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-white/10 shadow-sm">
                {logo ? (
                  <img
                    src={logo}
                    alt=""
                    className="h-full w-full object-contain p-3"
                  />
                ) : (
                  <Building2 size={42} strokeWidth={1.5} />
                )}
              </div>

              <div className="min-w-0">
                <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-white/90">
                  Volunteer organization
                </span>

                <h1 className="mb-0 mt-3 break-words font-display text-3xl font-bold text-white md:text-4xl">
                  {profile.name}
                </h1>

                {profile.location && (
                  <p className="mb-0 mt-3 flex items-center gap-2 text-sm text-white/80">
                    <MapPin size={18} />
                    {profile.location}
                  </p>
                )}
              </div>
            </div>

            {profile.description && (
              <p className="mb-0 mt-6 max-w-3xl leading-relaxed text-white/85">
                {profile.description}
              </p>
            )}

            {/* Contact information */}
            {(profile.publicEmail || profile.publicPhone || website) && (
              <div className="mt-6 flex flex-wrap gap-5 border-t border-white/20 pt-5 text-sm">

                {profile.publicEmail && (
                  <a
                    href={'mailto:' + profile.publicEmail}
                    className="flex items-center gap-2 break-all text-white hover:underline"
                  >
                    <Mail size={17} />
                    {profile.publicEmail}
                  </a>
                )}

                {profile.publicPhone && (
                  <a
                    href={'tel:' + profile.publicPhone}
                    className="flex items-center gap-2 text-white hover:underline"
                  >
                    <Phone size={17} />
                    {profile.publicPhone}
                  </a>
                )}

                {website && (
                  <a
                    href={website}
                    className="flex items-center gap-2 text-white hover:underline"
                  >
                    <Globe size={17} />
                    Visit website
                  </a>
                )}
              </div>
            )}
          </header>

          <PublishedListings
            key={id + '/opportunities'}
            id={pathId}
            resource="opportunities"
            title="Published opportunities"
          />

          <PublishedListings
            key={id + '/shifts'}
            id={pathId}
            resource="shifts"
            title="Published shifts"
          />
        </>
      )}
    </Container>
  );
}
