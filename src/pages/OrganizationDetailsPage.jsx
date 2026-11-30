import React from 'react';
import { Link, useParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import OpportunityGrid from '../components/OpportunityGrid.jsx';
import { useDashboardDemo } from '../context/DashboardDemoContext.jsx';
import { initialDemo } from '../data/dashboardDemo.js';
import { isValidWebsite } from '../data/mockAccounts.js';

export default function OrganizationDetailsPage() {
  const { id } = useParams();
  const { organization, organizationProfiles, opportunities } = useDashboardDemo();
  const listing = opportunities.find(item => item.organizationId === id);
  const profile = organizationProfiles[id] || (organization.id === id ? organization : null)
    || (initialDemo.organization.id === id ? initialDemo.organization : null)
    || (listing ? { id, name: listing.organizer } : null);

  if (!profile) return (
    <Container className="py-12">
      <h1>Organization not found</h1>
      <p>This organization is unavailable. Browse the current opportunities to find another team.</p>
      <Link to="/opportunities" className="inline-flex min-h-11 items-center font-semibold underline">Browse opportunities</Link>
    </Container>
  );

  return (
    <Container className="py-8 md:py-12">
      <Link to="/opportunities" className="inline-flex min-h-11 items-center font-semibold underline">← Back to opportunities</Link>
      <header className="mt-4 border-b border-(--line) pb-6">
        <p className="text-sm font-semibold text-(--muted)">Organization details · Demo profile</p>
        <h1 className="break-words font-display text-4xl font-bold">{profile.name || 'Community organization'}</h1>
        <p className="max-w-2xl">{profile.description || (id === initialDemo.organization.id
          ? 'AidConnect Community coordinates the sample volunteer opportunities on this board, from neighborhood cleanups to tutoring and food support.'
          : 'Explore this organization’s opportunities and scheduled shifts below.')}</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 [&_dt]:font-semibold [&_dd]:m-0 [&_dd]:break-words">
          <div><dt>Location</dt><dd>{profile.location || 'Lebanon'}</dd></div>
          <div><dt>Causes</dt><dd>{[...new Set(opportunities.filter(item => item.organizationId === id).map(item => item.cause))].join(' · ') || 'No causes listed yet'}</dd></div>
          {profile.website && isValidWebsite(profile.website) && <div><dt>Website</dt><dd><a className="inline-flex min-h-11 items-center underline" href={profile.website} target="_blank" rel="noreferrer">Visit organization website ↗</a></dd></div>}
        </dl>
      </header>
      <section aria-labelledby="organization-listings" className="pt-6">
        <h2 id="organization-listings" className="font-display text-2xl font-bold">Opportunities and shifts</h2>
        <OpportunityGrid organizationId={id} />
      </section>
    </Container>
  );
}
