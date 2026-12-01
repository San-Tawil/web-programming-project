import React, { createContext, useContext, useReducer, useState } from "react";
import useDashboardApi from "../hooks/useDashboardApi.js";
import { demoReducer, initialDemo } from "../data/dashboardDemo.js";

const DashboardDemoContext = createContext(null);
const sessionKey = "aidconnect-session";

function profileKey(account) {
  return "aidconnect-profile:" + account.id;
}

function withSavedProfile(account) {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey(account)));
    return saved ? { ...account, ...saved } : account;
  } catch {
    return account;
  }
}

function getSavedAccount() {
  try {
    const saved =
      sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey);

    if (!saved) return null;

    const account = JSON.parse(saved);

    if (
      !account?.id ||
      !["volunteer", "organizations"].includes(account.role)
    ) {
      return null;
    }

    return withSavedProfile(account);
  } catch {
    return null;
  }
}

function getInitialDemo(account) {
  if (!account) return initialDemo;

  const volunteer =
    account.role === "volunteer"
      ? {
          id:
            account.id === "volunteer-demo"
              ? initialDemo.volunteer.id
              : account.id,
          name: account.name,
          location: account.location,
          photo: account.photo,
          phone: account.phone,
          website: account.website,
          cv: account.cv,
          bio: account.bio,
          tags: account.tags,
        }
      : initialDemo.volunteer;

  const organization =
    account.role === "organizations"
      ? {
          description: account.description,
          id:
            account.id === "organizations-demo"
              ? initialDemo.organization.id
              : account.id,
          name: account.name,
          location: account.location,
          photo: account.photo,
          phone: account.phone,
          website: account.website,
        }
      : initialDemo.organization;

  let demo = demoReducer(initialDemo, {
    type: "selectVolunteer",
    volunteer,
  });

  demo = demoReducer(demo, {
    type: "selectOrganization",
    organization,
  });

  return account.role === "organizations"
    ? demoReducer(demo, {
        type: "updateProfile",
        role: "organization",
        changes: organization,
      })
    : demo;
}

export function DashboardDemoProvider({ children }) {
  const [account, setAccount] = useState(getSavedAccount);

  const [demo, localDispatch] = useReducer(
    demoReducer,
    account,
    getInitialDemo,
  );

  const accountRole = account?.role ?? null;
  const api = useDashboardApi(account);
  const apiMode = Boolean(account?.token);
  const remoteProfile = api.data?.profile || {
    id: account?.id,
    name: account?.name,
  };
  async function dispatch(action) {
    if (!apiMode) {
      localDispatch(action);
      return true;
    }
    if (
      action.type === "selectVolunteer" ||
      action.type === "selectOrganization" ||
      action.type === "updateProfile"
    ) {
      localDispatch(action);
      return true;
    }
    if (action.type === "join")
      return api.mutate("applications", "POST", {
        listingId: action.opportunityId,
      });
    if (action.type === "leave" || action.type === "review") {
      const signup = api.data?.signups.find(
        (item) =>
          item.opportunityId === action.opportunityId &&
          item.volunteerId ===
            (action.type === "review" ? action.volunteerId : account.id),
      );
      if (!signup) return false;
      return api.mutate(
        `applications/${signup.id}/${action.type === "leave" ? "cancel" : "review"}`,
        "PATCH",
        action.type === "review" ? { status: action.status } : undefined,
      );
    }
    if (action.type === "post")
      return api.mutate("listings", "POST", action.opportunity);
    if (action.type === "editOpportunity" || action.type === "editShift") {
      return api.mutate(
        `listings/${action.opportunityId}`,
        "PATCH",
        action.changes,
      );
    }
    if (action.type === "closeOpportunity" || action.type === "cancelShift") {
      return api.mutate(`listings/${action.opportunityId}/close`, "PATCH");
    }
    if (action.type === "deleteOpportunity") {
      return api.mutate(`listings/${action.opportunityId}`, "DELETE");
    }
    // Everything else is not connected to the API yet.
    return api.unsupported();
  }

  async function saveProfile(role, changes) {
    if (apiMode) {
      if (changes.photo || changes.cv)
        throw new Error(
          "Photo and CV uploads are not connected yet. Save text changes without attachments.",
        );
      const fields = Object.fromEntries(
        Object.entries(changes).filter(([key]) =>
          [
            "name",
            "location",
            "phone",
            "website",
            "bio",
            "tags",
            "description",
          ].includes(key),
        ),
      );
      if (!(await api.mutate("users/me", "PATCH", fields)))
        throw new Error(
          "Profile could not be saved. Check the API message and retry.",
        );
      return;
    }
    const accountRole = role === "organization" ? "organizations" : role;
    if (account?.role === accountRole) {
      const { name, location, phone, website, bio, tags } = changes;
      localStorage.setItem(
        profileKey(account),
        JSON.stringify({ name, location, phone, website, bio, tags }),
      );
    }
    dispatch({ type: "updateProfile", role, changes });
  }

  async function deleteAccount() {
    if (
      !apiMode ||
      !(await api.mutate("users/me", "DELETE", undefined, {
        refreshAfter: false,
      }))
    )
      return false;
    localStorage.removeItem(profileKey(account));
    localStorage.removeItem("aidconnect-remembered-email");
    selectAccount(null);
    return true;
  }

  function selectAccount(nextAccount, rememberMe = false) {
    if (nextAccount && !nextAccount.token)
      nextAccount = withSavedProfile(nextAccount);
    const volunteer =
      nextAccount?.role === "volunteer"
        ? {
            id:
              nextAccount.id === "volunteer-demo"
                ? initialDemo.volunteer.id
                : nextAccount.id,
            name: nextAccount.name,
            location: nextAccount.location,
            photo: nextAccount.photo,
            phone: nextAccount.phone,
            website: nextAccount.website,
            cv: nextAccount.cv,
            bio: nextAccount.bio,
            tags: nextAccount.tags,
          }
        : initialDemo.volunteer;

    const organization =
      nextAccount?.role === "organizations"
        ? {
            description: nextAccount.description,
            id:
              nextAccount.id === "organizations-demo"
                ? initialDemo.organization.id
                : nextAccount.id,
            name: nextAccount.name,
            location: nextAccount.location,
            photo: nextAccount.photo,
            phone: nextAccount.phone,
            website: nextAccount.website,
          }
        : initialDemo.organization;

    setAccount(nextAccount);

    dispatch({ type: "selectVolunteer", volunteer });
    dispatch({ type: "selectOrganization", organization });
    if (nextAccount?.role === "organizations") {
      dispatch({
        type: "updateProfile",
        role: "organization",
        changes: organization,
      });
    }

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

  return (
    <DashboardDemoContext.Provider
      value={{
        ...demo,
        ...(apiMode && {
          opportunities: api.data?.opportunities || [],
          signups: api.data?.signups || [],
          volunteer:
            accountRole === "volunteer" ? remoteProfile : demo.volunteer,
          organization:
            accountRole === "organizations" ? remoteProfile : demo.organization,
        }),
        apiMode,
        apiReady: Boolean(api.data),
        apiError: api.error,
        apiLoading: api.loading,
        apiBusy: api.busy,
        apiSummary: api.data?.summary,
        retryDashboard: api.retry,
        dispatch,
        accountRole,
        selectAccount,
        saveProfile,
        deleteAccount,
      }}
    >
      {children}
    </DashboardDemoContext.Provider>
  );
}

export function useDashboardDemo() {
  return useContext(DashboardDemoContext);
}
