import useMediaQuery from '../hooks/useMediaQuery.js';
import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  HandHeart,
  CalendarDays,
  MapPin,
  Search,
  SlidersHorizontal,
  ArrowRight,
  Building2,
  RotateCcw
} from 'lucide-react';
import Container from '../components/Container.jsx';
import CauseBadge, { causeBorder } from '../components/CauseBadge.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';

const filters=[
  ['q', 'Search', 'search'],
  ['region', 'Region', 'text'],
  ['cause', 'Cause', 'text'],
  ['from', 'From date', 'date'],
  ['to', 'Through date', 'date']
];

const inputClass='min-h-12 w-full rounded-xl border border-(--line) bg-(--panel) px-4 text-sm text-(--text) focus:border-(--primary)';

const buttonClass='inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-(--line) bg-(--panel) px-5 font-semibold text-(--text) transition-colors hover:border-(--primary) disabled:cursor-default disabled:opacity-50';

function formatDate(value) {
  if (!value) return 'Flexible dates';

  const date=new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function CatalogResults({ params, setParams, body, error, retry }) {
  function changePage(page) {
    const next=new URLSearchParams(params);
    next.set('page', String(page));
    setParams(next);
  }

  if (error) {
    return (
      <div role="alert" className="mt-8 rounded-2xl border border-(--line) bg-(--panel) p-6">
        <p>{error}</p>

        <button className={buttonClass} onClick={retry}>
          Retry
        </button>
      </div>
    );
  }

  if (!body) {
    return (
      <p role="status" className="py-10 text-center text-(--muted)">
        Loading listings…
      </p>
    );
  }

  const {
    data,
    pagination: { total, page, totalPages }
  }=body;

  return (
    <section className="mt-8">

      {/* Results heading */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 font-display text-2xl font-bold">
          Explore listings
        </h2>

        <p role="status" className="m-0 text-sm text-(--muted)">
          {total} {total === 1 ? 'listing' : 'listings'}
          {totalPages > 0 && ' · Page ' + page + ' of ' + totalPages}
        </p>
      </div>

      {/* Empty results */}
      {data.length === 0 && (
        <div className="rounded-2xl border border-dashed border-(--line) bg-(--panel) p-10 text-center">
          <Search
            size={36}
            className="mx-auto mb-4 text-(--muted)"
          />

          <h3 className="text-xl font-bold">
            No listings found
          </h3>

          <p className="mb-0 text-(--muted)">
            Try adjusting or clearing your filters.
          </p>
        </div>
      )}

      {/* Listing cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.map(item => {
          const isShift=item.kind === 'shift';

          const detailsPath='/' +
            (isShift ? 'shifts' : 'opportunities') +
            '/' + item.id;

          const ListingIcon=isShift ? CalendarDays : HandHeart;

          return (
            <article
              key={item.id}
              className={
                'group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-(--line) border-t-4 bg-(--panel) p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ' +
                causeBorder(item.cause)
              }
            >
              <div className="flex items-center justify-between gap-3">
                <CauseBadge cause={item.cause} />

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
                  <ListingIcon size={22} />
                </div>
              </div>

              <h3 className="mb-2 mt-4 break-words font-display text-xl font-bold">
                <Link
                  to={detailsPath}
                  className="text-(--text) no-underline hover:text-(--primary)"
                >
                  {item.title}
                </Link>
              </h3>

              {item.organizationId && (
                <Link
                  to={'/organizations/' + item.organizationId}
                  className="mb-4 flex w-fit items-center gap-2 text-sm font-medium text-(--primary) no-underline hover:underline"
                >
                  <Building2 size={16} className="shrink-0" />

                  {item.organizer || 'View organization'}
                </Link>
              )}

              {item.description && (
                <p className="mb-5 line-clamp-3 text-sm leading-relaxed text-(--muted)">
                  {item.description}
                </p>
              )}

              {/* Location and date */}
              <div className="mt-auto grid gap-3 border-t border-(--line) pt-4 text-sm text-(--muted)">
                {(item.location || item.region) && (
                  <div className="flex items-center gap-2">
                    <MapPin
                      size={17}
                      className="shrink-0 text-(--primary)"
                    />

                    <span>
                      {[...new Set(
                        [item.location, item.region].filter(Boolean)
                      )].join(' · ')}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <CalendarDays
                    size={17}
                    className="shrink-0 text-(--primary)"
                  />

                  <span>{formatDate(item.date)}</span>
                </div>
              </div>

              <Link
                to={detailsPath}
                className="mt-5 flex min-h-11 items-center justify-between rounded-xl bg-aid-primary/10 px-4 text-sm font-semibold text-(--primary) no-underline transition-colors hover:bg-aid-primary hover:text-white"
              >
                View details
                <span className="sr-only">: {item.title}</span>

                <ArrowRight
                  size={18}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>
            </article>
          );
        })}
      </div>

      {/* Pagination */}
      {(page > 1 || page < totalPages) && (
        <nav
          className="mt-8 flex flex-wrap items-center justify-center gap-4"
          aria-label="Catalog pages"
        >
          <button
            className={buttonClass}
            disabled={page <= 1}
            onClick={() => changePage(page - 1)}
          >
            Previous
          </button>

          <span className="text-sm text-(--muted)">
            Page {page} of {totalPages}
          </span>

          <button
            className={buttonClass}
            disabled={page >= totalPages}
            onClick={() => changePage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}

export default function OpportunitiesPage() {
  const [params, setParams]=useSearchParams();

  const resource=params.get('type') === 'shifts'
    ? 'shifts'
    : 'opportunities';

  const query=new URLSearchParams();

  for (const key of ['q', 'region', 'cause', 'from', 'to', 'page', 'limit']) {
    if (params.has(key)) query.set(key, params.get(key));
  }

  // Support existing bookmarked links
  if (!query.has('q') && params.get('search')) {
    query.set('q', params.get('search'));
  }

  if (params.get('date')) {
    for (const bound of ['from', 'to']) {
      if (!query.has(bound)) {
        query.set(bound, params.get('date'));
      }
    }
  }

  const result=useCatalogRead(resource + '?' + query);

  function search(event) {
    event.preventDefault();

    const next=new URLSearchParams();

    for (const [key, value] of new FormData(event.currentTarget)) {
      if (value.trim()) next.set(key, value.trim());
    }

    if (resource === 'shifts') next.set('type', 'shifts');

    setParams(next);
  }

  function switchType(nextType) {
    const next=new URLSearchParams(query);

    next.delete('page');
    next.set('type', nextType);

    setParams(next);
  }

  const shift=params.get('shift');
  const desktop = useMediaQuery('(min-width: 1024px)');

  return (
    <Container className="py-6 md:py-10">

      {/* Page header */}
      <header className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-aid-footer to-aid-primary px-7 py-9 text-white shadow-md md:px-10 md:py-12">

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
            size={160}
            strokeWidth={0.8}
            className="absolute right-12 top-1/2 hidden -translate-y-1/2 rotate-[-12deg] text-white/10 md:block"
          />
        </div>

        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium">
            <HandHeart size={16} />
            Make a difference
          </span>

          <h1 className="mb-3 mt-4 font-display text-3xl font-bold text-white md:text-4xl">
            Find your next volunteer opportunity
          </h1>

          <p className="mb-0 max-w-xl leading-relaxed text-white/80">
            Discover opportunities and shifts that match your
            interests, location and availability.
          </p>
        </div>
      </header>

      {shift && (
        <Link
          className="mt-4 inline-flex items-center gap-2 font-semibold text-(--primary)"
          to={'/shifts/' + encodeURIComponent(shift)}
        >
          Open selected listing
          <ArrowRight size={17} />
        </Link>
      )}

      <div className="mt-7 grid items-start gap-7 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24">
      <details open={desktop}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold lg:hidden">Filter listings</summary>
      {/* Filters panel */}
      <div className="rounded-2xl border border-(--line) bg-(--panel) p-5 shadow-sm">

        {/* Listing type tabs */}
        <nav
          aria-label="Listing type"
          className="mb-6 grid w-full grid-cols-2 gap-1 rounded-xl border border-(--line) bg-aid-primary/5 p-1 sm:w-fit"
        >
          {['opportunities', 'shifts'].map(type => {
            const active=type === resource;
            const TabIcon=type === 'shifts'
              ? CalendarDays
              : HandHeart;

            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => switchType(type)}
                className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border-0 px-4 text-sm font-semibold transition-colors sm:px-6 ${
                  active
                    ? 'bg-aid-primary text-white shadow-sm'
                    : 'bg-transparent text-(--muted) hover:bg-aid-primary/10'
                }`}
              >
                <TabIcon size={18} />

                {type === 'shifts' ? 'Shifts' : 'Opportunities'}
              </button>
            );
          })}
        </nav>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
            <SlidersHorizontal size={20} />
          </div>

          <h2 className="m-0 font-display text-lg font-bold">
            Filter listings
          </h2>
        </div>

        {/* Search and filters */}
        <form
          key={params.toString()}
          onSubmit={search}
          aria-label="Catalog filters"
          className="grid gap-4"
        >
          {filters.map(([key, label, type]) => (
            <div key={key} className="grid gap-2">

              <label
                htmlFor={'catalog-' + key}
                className="text-sm font-semibold text-(--text)"
              >
                {label}
              </label>

              {key === 'region' || key === 'cause' ? (
                <select
                  id={'catalog-' + key}
                  className={inputClass}
                  name={key}
                  defaultValue={query.get(key) || ''}
                >
                  <option value="">
                    All {key === 'region' ? 'regions' : 'causes'}
                  </option>

                  {[...new Set([
                    query.get(key),
                    ...(result.body?.filters?.[key] || [])
                  ])]
                    .filter(Boolean)
                    .sort()
                    .map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                </select>
              ) : (
                <div className="relative">
                  {key === 'q' && (
                    <Search
                      size={18}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-(--muted)"
                    />
                  )}

                  <input
                    id={'catalog-' + key}
                    className={inputClass + (key === 'q' ? ' pl-10' : '')}
                    name={key}
                    type={type}
                    defaultValue={query.get(key) || ''}
                    maxLength={200}
                    placeholder={
                      key === 'q'
                        ? 'Title, description or location'
                        : undefined
                    }
                  />
                </div>
              )}
            </div>
          ))}

          {/* Filter buttons */}
          <div className="flex flex-wrap items-end gap-2">
            <button
              type="submit"
              className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-aid-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-aid-footer"
            >
              <Search size={17} />
              Apply filters
            </button>

            <button
              className={buttonClass + ' min-h-12 text-sm'}
              type="reset"
              onClick={() => setParams(
                resource === 'shifts' ? { type: resource } : {}
              )}
            >
              <RotateCcw size={16} />
              Clear
            </button>
          </div>
        </form>
      </div>

      </details>
      </aside>
      <div className="min-w-0">
      <CatalogResults
        params={params}
        setParams={setParams}
        {...result}
      />
      </div>
      </div>
    </Container>
  );
}
