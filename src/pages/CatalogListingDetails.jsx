import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';
import OpportunityDetailsPage from './OpportunityDetailsPage.jsx';

// Phase 1 dashboard links still identify local demo records by slug.
export default function CatalogListingDetails({ resource = 'opportunities' }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (params.get('from') === 'dashboard') return <OpportunityDetailsPage />;
  if (resource === 'opportunities' && !/^[a-f\d]{24}$/i.test(id)) return <OpportunityDetailsPage />;
  return <PublicDetails path={resource + '/' + encodeURIComponent(id)} />;
}

function PublicDetails({ path }) {
  const { body, error, retry } = useCatalogRead(path);
  const item = body?.data;
  return <Container className="py-8">
    <Link className="underline" to="/opportunities">Back to catalog</Link>
    {error ? <div role="alert"><h1>Listing unavailable</h1><p>{error}</p><button onClick={retry}>Retry</button></div> :
      !item ? <p role="status">Loading listing…</p> : <>
        <h1>{item.title}</h1><p>{item.description}</p>
        <dl>{[['Cause',item.cause],['Location',item.location],['Region',item.region],['Date',item.date?.slice(0,10) || 'Flexible dates'],['Start time',item.startTime],['End time',item.endTime],['Capacity',item.capacity],['Preparation',item.bring]].filter(([,value]) => value != null).map(([label,value]) =>
          <div key={label}><dt className="font-semibold">{label}</dt><dd>{value}</dd></div>)}</dl>
        <Link className="underline" to={'/organizations/' + item.organizationId}>{item.organizer || 'View organization'}</Link>
      </>}
  </Container>;
}
