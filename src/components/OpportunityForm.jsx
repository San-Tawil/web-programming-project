import React, { useState } from "react";
import { useDashboardDemo } from "../context/DashboardDemoContext.jsx";
import {
  isClosed,
  listingScheduleError,
  opportunityEditError,
  spotsFilled,
} from "../data/dashboardDemo.js";

const field =
  "w-full rounded-md border border-(--line) bg-(--bg) px-3 py-2 text-(--text)";
const causes = [
  "Environment",
  "Food support",
  "Education",
  "Health",
  "Animal welfare",
  "Community support",
  "Senior support",
  "Arts and culture",
  "Youth sports",
  "Accessibility",
];

export default function OpportunityForm({ kind, listing, onSave, onCancel }) {
  const { dispatch, opportunities, organization, signups, apiError, apiBusy } =
    useDashboardDemo();
  const [parentId, setParentId] = useState(listing?.parentId ?? "");
  const [notice, setNotice] = useState("");
  const [tried, setTried] = useState(false);
  const message =
    notice ||
    (tried
      ? apiError || "This listing could not be saved. Please try again."
      : "");
  const isShift = kind === "shift";
  const optionalSchedule = !isShift && listing && !listing.date;
  const parents = opportunities.filter(
    (item) =>
      item.kind === "opportunity" && item.organizationId === organization.id,
  );
  const parent = parents.find((item) => item.id === parentId);
  const minCapacity = listing
    ? Math.max(1, spotsFilled(signups, listing.id))
    : 1;
  const today = new Date().toLocaleDateString("sv-SE");

  async function addListing(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = data.get("title").trim();
    const location = parent?.location ?? data.get("location").trim();
    const description = parent?.description ?? data.get("description").trim();
    const startTime = data.get("startTime");
    const endTime = data.get("endTime");
    if (!title || !location || !description) {
      setNotice("Enter a title, location, and description.");
      return;
    }
    const opportunity = {
      kind,
      title,
      location,
      description,
      cause: parent?.cause ?? data.get("cause"),
      capacity: Number(data.get("capacity")),
      signup: data.get("signup"),
      date: data.get("date"),
      startTime,
      endTime,
      ...(isShift && { parentId }),
    };
    const error =
      listing && !isShift
        ? opportunityEditError(
            { ...opportunity, id: listing.id },
            opportunities,
          )
        : listingScheduleError(opportunity, parent);
    if (error || (listing && isClosed(listing))) {
      setNotice(
        error || "Listings that have already started cannot be edited.",
      );
      return;
    }
    setNotice("");
    setTried(false);
    const saved = await dispatch(
      listing
        ? {
            type: isShift ? "editShift" : "editOpportunity",
            opportunityId: listing.id,
            changes: opportunity,
          }
        : { type: "post", opportunity },
    );
    if (!saved) {
      setTried(true);
      return;
    }
    onSave(title);
  }

  return (
    <form
      className="grid gap-4 text-sm sm:grid-cols-2 [&_label]:grid [&_label]:gap-1"
      onSubmit={addListing}
    >
      <label className="sm:col-span-2">
        Title{" "}
        <input
          className={field}
          name="title"
          defaultValue={listing?.title}
          required
          maxLength={80}
        />
      </label>
      {isShift && (
        <label>
          Program (optional)
          <select
            className={field}
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
          >
            <option value="">Standalone shift</option>
            {parents.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {parent && (
        <p className="m-0 rounded-md bg-(--nav-panel) p-3 text-(--muted)">
          Part of <strong>{parent.title}</strong>. This shift uses the program’s
          cause, location, and description.
        </p>
      )}
      {!parent && (
        <>
          <label>
            Cause
            <select
              className={field}
              name="cause"
              defaultValue={listing?.cause}
            >
              {causes.map((cause) => (
                <option key={cause}>{cause}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
        <label>
          Date{" "}
          <input
            className={field}
            type="date"
            name="date"
            min={parent?.date > today ? parent.date : today}
            defaultValue={listing?.date}
            required={!optionalSchedule}
          />
        </label>
        <label>
          Start time{" "}
          <input
            className={field}
            type="time"
            name="startTime"
            defaultValue={listing?.startTime}
            required={!optionalSchedule}
          />
        </label>
        <label>
          End time{" "}
          <input
            className={field}
            type="time"
            name="endTime"
            defaultValue={listing?.endTime}
            required={!optionalSchedule}
          />
        </label>
      </div>
      {!parent && (
        <label>
          Location{" "}
          <input
            className={field}
            name="location"
            defaultValue={listing?.location}
            required
            maxLength={100}
          />
        </label>
      )}
      <label>
        Capacity{" "}
        <input
          className={field}
          type="number"
          name="capacity"
          min={minCapacity}
          max={100}
          defaultValue={listing?.capacity}
          required
        />
      </label>
      <label>
        Signup type
        <select
          className={field}
          name="signup"
          defaultValue={listing?.signup ?? "open"}
        >
          <option value="open">Open signup</option>
          <option value="approval">Approval required</option>
        </select>
      </label>
      {!parent && (
        <label className="sm:col-span-2">
          Description{" "}
          <textarea
            className={field}
            name="description"
            defaultValue={listing?.description}
            required
            rows={3}
            maxLength={300}
          />
        </label>
      )}
      <p
        role="status"
        className={message ? "m-0 text-(--muted) sm:col-span-2" : "sr-only"}
      >
        {message}
      </p>
      <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
        <button
          type="button"
          className="min-h-11 cursor-pointer rounded-md border border-(--line) bg-(--bg) px-4 font-semibold text-(--text)"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={apiBusy}
          className="min-h-11 cursor-pointer rounded-md border-0 bg-(--primary) px-4 font-semibold text-(--bg) disabled:opacity-60"
        >
          {listing ? "Save changes" : `Add ${kind}`}
        </button>
      </div>
    </form>
  );
}
