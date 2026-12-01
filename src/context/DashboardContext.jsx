import React, { createContext, useContext, useState } from 'react';
import useDashboardApi from '../hooks/useDashboardApi.js';

const DashboardContext = createContext(null);
const sessionKey = 'aidconnect-session';

function getSavedAccount() {
  try {
    const account = JSON.parse(sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey) || 'null');
    return account?.id && account.token && ['volunteer', 'organizations'].includes(account.role) ? account : null;
  } catch { return null; }
}

export function DashboardProvider({ children }) {
  const [account, setAccount] = useState(getSavedAccount);
  const accountRole = account?.role ?? null;
  const api = useDashboardApi(account);
  const apiMode = Boolean(account?.token);
  const remoteProfile = api.data?.profile || { id: account?.id, name: account?.name || '' };
  async function dispatch(action) {
    if (!apiMode) return false;
    if (action.type === 'join') return api.mutate('applications', 'POST', { listingId: action.opportunityId });
    if (action.type === 'leave' || action.type === 'review') {
      const signup = api.data?.signups.find(item => item.opportunityId === action.opportunityId &&
        item.volunteerId === (action.type === 'review' ? action.volunteerId : account.id));
      if (!signup) return false;
      return api.mutate(`applications/${signup.id}/${action.type === 'leave' ? 'cancel' : 'review'}`, 'PATCH',
        action.type === 'review' ? { status: action.status } : undefined);
    }
    if (action.type === 'logHours') return api.mutate('hours', 'POST', { title: action.entry.title, date: action.entry.date, hours: action.entry.hours });
    if (action.type === 'removeHours') return api.mutate(`hours/${action.id}`, 'DELETE');
    if (action.type === 'togglePlan') return api.mutate(`plans/${action.opportunityId}`, 'PUT', { planned: !(api.data?.plannedByVolunteer?.[account.id] || []).includes(action.opportunityId) });
    if (action.type === 'rateVolunteer') return api.mutate(`volunteers/${action.volunteerId}/rating`, 'PUT', { stars: action.stars });
    if (action.type === 'post') return api.mutate('listings', 'POST', action.opportunity);
    if (action.type === 'editShift' || action.type === 'editOpportunity') return api.mutate(`listings/${action.opportunityId}`, 'PATCH', action.changes);
    if (action.type === 'closeOpportunity' || action.type === 'cancelShift') return api.mutate(`listings/${action.opportunityId}/close`, 'PATCH');
    if (action.type === 'deleteOpportunity') return api.mutate(`listings/${action.opportunityId}`, 'DELETE');
    return api.unsupported();
  }

  async function saveProfile(role, changes) {
    if (apiMode) {
      const fields = Object.fromEntries(Object.entries(changes).filter(([key]) => ['name', 'location', 'phone', 'website', 'bio', 'tags', 'description'].includes(key)));
      if (!await api.mutate('users/me', 'PATCH', fields)) throw new Error('Profile could not be saved. Check the API message and retry.');
      for (const kind of ['photo', 'cv']) if (changes[kind] && !await api.mutate(`users/me/files/${kind}`, 'PUT', changes[kind])) throw new Error('Profile text saved, but the file upload failed. Please retry.');
      return;
    }
    throw new Error('Log in to save your profile.');
  }

  async function deleteAccount() {
    if (!apiMode || !await api.mutate('users/me', 'DELETE', undefined, { refreshAfter: false })) return false;
    localStorage.removeItem('aidconnect-remembered-email');
    selectAccount(null);
    return true;
  }

  function selectAccount(nextAccount, rememberMe = false) {
    if (nextAccount && (!nextAccount.token || !['volunteer', 'organizations'].includes(nextAccount.role))) {
      throw new Error('A valid API session is required.');
    }
    setAccount(nextAccount);
    localStorage.removeItem(sessionKey);
    sessionStorage.removeItem(sessionKey);

    if (nextAccount) {
      const savedAccount = {
        id: nextAccount.id,
        role: nextAccount.role,
        name: nextAccount.name,
        email: nextAccount.email,
        description: nextAccount.description,
        phone: nextAccount.phone,
        website: nextAccount.website,
        location: nextAccount.location,
        token: nextAccount.token,
      };

      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem(sessionKey, JSON.stringify(savedAccount));
    }
  }

  return <DashboardContext.Provider value={{
    opportunities: api.data?.opportunities || [], signups: api.data?.signups || [],
    volunteer: accountRole === 'volunteer' ? remoteProfile : { name: '' },
    organization: accountRole === 'organizations' ? remoteProfile : { name: '' },
    plannedByVolunteer: api.data?.plannedByVolunteer || {}, hoursByVolunteer: api.data?.hoursByVolunteer || {},
    volunteerRatings: api.data?.volunteerRatings || {},
    fileToken: account?.token, apiMode, apiReady: Boolean(api.data), apiError: api.error,
    apiLoading: api.loading, apiBusy: api.busy, apiSummary: api.data?.summary, retryDashboard: api.retry,
    dispatch, accountRole, selectAccount, saveProfile, deleteAccount,
  }}>{children}</DashboardContext.Provider>;
}

export function useDashboard() { return useContext(DashboardContext); }
