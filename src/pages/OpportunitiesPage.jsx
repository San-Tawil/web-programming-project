import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import OpportunityGrid from '../components/OpportunityGrid.jsx';
import { useDashboardDemo } from '../context/DashboardDemoContext.jsx';
import { listingRegion } from '../data/catalogFilters.js';

export default function OpportunitiesPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const region = params.get('region') || '';
  const date = params.get('date') || '';
  const { accountRole, opportunities, organization } = useDashboardDemo();
  const organizationView = accountRole === 'organizations';
  const cause = params.get('cause');
  const shiftId = params.get('shift');
  const available = organizationView ? opportunities.filter(item => item.organizationId === organization.id) : opportunities;
  const regions = [...new Set(available.map(listingRegion).filter(Boolean))].sort();
  const causes = [...new Set(available.map(item => item.cause).filter(Boolean))].sort();
  const controlClass = 'min-h-11 min-w-0 rounded-lg border border-(--line) bg-(--panel) px-3 text-(--text)';
  function updateFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }
  return (
    <div className="font-body [&_:is(h1,h2,h3)]:font-display [&_:is(h1,h2,h3)]:tracking-[-0.02em]">
      <section aria-labelledby="opportunities-title" className="mx-auto w-[calc(100%-2rem)] max-w-[1120px] pt-6 pb-12 sm:w-[calc(100%-3rem)] md:py-12">
        <h1 id="opportunities-title" className="mb-2 text-[clamp(2rem,5vw,4.2rem)] font-bold">{shiftId ? 'Shift details' : cause || (organizationView ? 'My organization’s opportunities' : 'All opportunities')}</h1>
        <p className="m-0 text-sm text-(--muted)">{organizationView ? 'Listings posted by your organization' : 'Sample listings for the course demo'}</p>
        <div className="mt-3 mb-2 flex flex-wrap items-center gap-3">
          {accountRole ? (
            <Link to={`/${accountRole}/dashboard`} className="font-semibold underline">
              {accountRole === 'volunteer' ? 'My volunteer dashboard' : 'My organization dashboard'}
            </Link>
          ) : (
            <>
              <Link to="/login" className="inline-flex min-h-11 items-center rounded-md bg-aid-primary px-3 font-semibold text-white">Log in</Link>
              <Link to="/register" className="inline-flex min-h-11 items-center rounded-md border border-(--line) px-3 font-semibold">Sign up</Link>
            </>
          )}
        </div>
        {(cause || shiftId) && <Link to="/opportunities" className="underline">{organizationView ? 'See my organization’s opportunities' : 'See all opportunities'}</Link>}
        {!shiftId && (
          <fieldset className="mt-6 rounded-xl border border-(--line) p-4">
            <legend className="px-2 font-semibold">Find an opportunity</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-1 text-sm font-semibold">Search
                <input type="search" value={search} onChange={event => updateFilter('search', event.target.value)} className={controlClass} placeholder="Title, cause, or location" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Region
                <select value={region} onChange={event => updateFilter('region', event.target.value)} className={controlClass}>
                  <option value="">All regions</option>
                  {region && !regions.includes(region) && <option value={region}>{region}</option>}
                  {regions.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">Date
                <input type="date" value={date} onChange={event => updateFilter('date', event.target.value)} className={controlClass} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Cause
                <select value={cause || ''} onChange={event => updateFilter('cause', event.target.value)} className={controlClass}>
                  <option value="">All causes</option>
                  {cause && !causes.includes(cause) && <option value={cause}>{cause}</option>}
                  {causes.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <button type="button" onClick={() => setParams({})} disabled={!search && !region && !date && !cause} className="mt-3 inline-flex min-h-11 cursor-pointer items-center font-semibold underline disabled:cursor-default disabled:opacity-50">Clear filters</button>
          </fieldset>
        )}
        <OpportunityGrid cause={cause} shiftId={shiftId} search={search} region={region} date={date} />
      </section>
    </div>
  );
}
