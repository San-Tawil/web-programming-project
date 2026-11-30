import React, { useState } from 'react';
import { useDashboardDemo } from '../context/DashboardDemoContext.jsx';
import { listingStatus, signupAction } from '../data/dashboardDemo.js';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Container from '../components/Container.jsx';
import { useCatalogRead } from '../hooks/useCatalogRead.js';
import OpportunityDetailsPage from './OpportunityDetailsPage.jsx';

// Phase 1 dashboard links still identify local demo records by slug.
export default function CatalogListingDetails({ resource = 'opportunities' }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (params.get('from') === 'dashboard' || !/^[a-f\d]{24}$/i.test(id)) return <OpportunityDetailsPage />;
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
        <PublicSignup item={item} />
      </>}
  </Container>;
}

function PublicSignup({ item }) {
  const { accountRole, apiMode, apiBusy, apiError, apiReady, signups, volunteer, dispatch } = useDashboardDemo();
  const [notice, setNotice] = useState('');
  if (!accountRole || !apiMode) return <Link className="mt-5 inline-flex min-h-11 items-center font-semibold underline" to="/login">Log in to join</Link>;
  if (accountRole !== 'volunteer') return null;
  const signup = signups.find(row => row.opportunityId === item.id && row.volunteerId === volunteer.id);
  const action = signupAction(item, signup?.status, listingStatus(item, signups));
  return <div className="mt-6 border-t border-(--line) pt-5">
    <button type="button" disabled={!apiReady || apiBusy || action.disabled} className="min-h-11 rounded-lg bg-(--primary) px-5 font-semibold text-(--bg) disabled:opacity-50"
      onClick={async () => { if (await dispatch({ type: action.type, opportunityId: item.id })) setNotice(action.type === 'leave' ? 'You have withdrawn from this listing.' : item.signup === 'approval' ? 'Application submitted.' : 'Your place is reserved.'); }}>{action.label}</button>
    <p role={apiError ? 'alert' : 'status'}>{apiError || notice || signup?.status || ''}</p>
  </div>;
}
