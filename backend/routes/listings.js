import express from "express";
import { ObjectId } from "mongodb";
import { db, client } from "../config/db.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { beirutNow, validateListing } from "../utils/listingValidation.js";

const router = express.Router();

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const toId = (value) => {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) {
    throw new ApiError(400, "Expected a 24-character hexadecimal ID.");
  }
  return new ObjectId(value);
};

const dayOf = (date) => new Date(date).toISOString().slice(0, 10);
const startOf = (listing) =>
  `${dayOf(listing.date)}T${listing.startTime || "00:00"}`;

const present = ({ _id, organizationId, parentId, date, ...row }) => ({
  ...row,
  id: String(_id),
  organizationId: String(organizationId),
  ...(parentId && { parentId: String(parentId) }),
  ...(date && { date: dayOf(date) }),
  closed: row.status !== "Published",
});

// TODO: swap for Melissa's shared role middleware if it fits
async function requireOrganization(req, res, next) {
  try {
    const user = await db
      .collection("users")
      .findOne({ _id: toId(req.user.id) }, { projection: { passwordHash: 0 } });
    if (!user) throw new ApiError(401, "Please log in again.");
    if (user.role !== "organizations")
      throw new ApiError(403, "Only organizations can manage listings.");
    req.actor = user;
    next();
  } catch (error) {
    next(error);
  }
}

const guard = [authMiddleware, requireOrganization];

async function getOwnedListing(id, actor) {
  const listing = await db.collection("listings").findOne({ _id: toId(id) });
  if (!listing) throw new ApiError(404, "Listing not found.");
  if (!listing.organizationId.equals(actor._id))
    throw new ApiError(403, "You do not own this listing.");
  return listing;
}

/**
 * @swagger
 * /api/listings:
 *   post:
 *     summary: Create an opportunity or shift (organizations only)
 *     tags: [Listings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [kind, title, capacity, signup, date, startTime, endTime]
 *             properties:
 *               kind: { type: string, enum: [opportunity, shift] }
 *               title: { type: string, maxLength: 80 }
 *               description: { type: string, maxLength: 300 }
 *               cause: { type: string }
 *               location: { type: string, maxLength: 100 }
 *               capacity: { type: integer, minimum: 1, maximum: 100 }
 *               signup: { type: string, enum: [open, approval] }
 *               date: { type: string, example: "2027-01-15" }
 *               startTime: { type: string, example: "09:00" }
 *               endTime: { type: string, example: "11:00" }
 *               parentId: { type: string, description: "Shifts only; an opportunity you own" }
 *     responses:
 *       201: { description: "Listing created; the response is wrapped in data" }
 *       400: { description: "Invalid input" }
 *       401: { description: "Missing or expired token" }
 *       403: { description: "Not an organization, or the parent opportunity is not yours" }
 *       409: { description: "The parent opportunity is closed" }
 * /api/listings/{id}:
 *   patch:
 *     summary: Edit a listing you own (not closed or started)
 *     tags: [Listings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { name: id, in: path, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               cause: { type: string }
 *               location: { type: string }
 *               capacity: { type: integer }
 *               signup: { type: string, enum: [open, approval] }
 *               date: { type: string }
 *               startTime: { type: string }
 *               endTime: { type: string }
 *     responses:
 *       200: { description: "Listing updated" }
 *       400: { description: "Invalid input" }
 *       403: { description: "You do not own this listing" }
 *       404: { description: "Listing not found" }
 *       409: { description: "Closed, already started, or a capacity or schedule conflict" }
 *   delete:
 *     summary: Delete a listing you own, with its applications
 *     tags: [Listings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { name: id, in: path, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: "Deleted; linked shifts become standalone" }
 *       403: { description: "You do not own this listing" }
 *       404: { description: "Listing not found" }
 * /api/listings/{id}/close:
 *   patch:
 *     summary: Close an opportunity's signup, or cancel a shift
 *     tags: [Listings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { name: id, in: path, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: "Listing closed; repeating the call succeeds" }
 *       403: { description: "You do not own this listing" }
 *       404: { description: "Listing not found" }
 */
router.post("/", guard, async (req, res) => {
  const body = req.body || {};

  let parent = null;
  if (body.kind === "shift" && body.parentId) {
    parent = await getOwnedListing(body.parentId, req.actor);
    if (parent.kind !== "opportunity")
      throw new ApiError(400, "A shift can only belong to an opportunity.");
    if (parent.status !== "Published")
      throw new ApiError(409, "That opportunity is closed.");
  }

  const { error, value } = validateListing(body, {
    inherited: Boolean(parent),
  });
  if (error) throw new ApiError(400, error);

  if (
    parent?.date &&
    `${dayOf(value.date)}T${value.startTime}` < startOf(parent)
  ) {
    throw new ApiError(400, "A shift cannot start before its program.");
  }

  const now = new Date();
  const listing = {
    ...value,
    ...(parent && {
      parentId: parent._id,
      cause: parent.cause,
      location: parent.location,
      region: parent.region || parent.location,
      description: parent.description,
    }),
    organizationId: req.actor._id,
    organizer: req.actor.name,
    status: "Published",
    createdAt: now,
    updatedAt: now,
  };
  const result = await db.collection("listings").insertOne(listing);
  res
    .status(201)
    .json({ data: present({ ...listing, _id: result.insertedId }) });
});

const editableFields = [
  "title",
  "description",
  "cause",
  "location",
  "capacity",
  "signup",
  "date",
  "startTime",
  "endTime",
];

router.patch("/:id", guard, async (req, res) => {
  const listing = await getOwnedListing(req.params.id, req.actor);
  if (listing.status !== "Published" || listing.cancelled) {
    throw new ApiError(409, "Closed listings cannot be edited.");
  }
  if (listing.date && startOf(listing) <= beirutNow()) {
    throw new ApiError(
      409,
      "Listings that have already started cannot be edited.",
    );
  }

  const changes = Object.fromEntries(
    Object.entries(req.body || {}).filter(([key]) =>
      editableFields.includes(key),
    ),
  );
  if (!Object.keys(changes).length)
    throw new ApiError(400, "Provide fields to update.");

  const hasParent = Boolean(listing.parentId);
  const { error, value } = validateListing(
    {
      ...listing,
      date: listing.date ? dayOf(listing.date) : "",
      region:
        listing.region === listing.location
          ? (changes.location ?? listing.location)
          : listing.region,
      ...changes,
    },
    { inherited: hasParent, scheduleOptional: !listing.date },
  );
  if (error) throw new ApiError(400, error);

  const listings = db.collection("listings");

  // capacity cannot drop below the volunteers already confirmed
  const filled = await db.collection("applications").countDocuments({
    listingId: listing._id,
    status: { $in: ["Reserved", "Accepted"] },
  });
  if (value.capacity < filled) {
    throw new ApiError(
      409,
      `Capacity cannot be lower than the ${filled} confirmed volunteers.`,
    );
  }

  // keep shifts and their opportunity consistent
  if (value.date) {
    const newStart = `${dayOf(value.date)}T${value.startTime}`;
    if (hasParent) {
      const parent = await listings.findOne({ _id: listing.parentId });
      if (parent?.date && newStart < startOf(parent)) {
        throw new ApiError(409, "A shift cannot start before its program.");
      }
    } else if (listing.kind === "opportunity") {
      const shifts = await listings
        .find({
          parentId: listing._id,
          status: "Published",
          cancelled: { $ne: true },
          date: { $exists: true },
        })
        .toArray();
      if (shifts.some((shift) => startOf(shift) < newStart)) {
        throw new ApiError(
          409,
          "The opportunity cannot start after one of its linked shifts.",
        );
      }
    }
  }

  // shifts inside a program keep the program's cause, location and description
  const keys = [
    "title",
    "capacity",
    "signup",
    ...(hasParent ? [] : ["description", "cause", "location", "region"]),
    ...(value.date ? ["date", "startTime", "endTime"] : []),
  ];
  const set = {
    ...Object.fromEntries(keys.map((key) => [key, value[key]])),
    updatedAt: new Date(),
  };

  await listings.updateOne({ _id: listing._id }, { $set: set });
  if (listing.kind === "opportunity") {
    await listings.updateMany(
      { parentId: listing._id },
      {
        $set: {
          cause: set.cause,
          location: set.location,
          region: set.region,
          description: set.description,
        },
      },
    );
  }

  res.json({ data: present(await listings.findOne({ _id: listing._id })) });
});

// Closes an opportunity's signup, or cancels a shift. Existing applications stay on record.
router.patch("/:id/close", guard, async (req, res) => {
  const listing = await getOwnedListing(req.params.id, req.actor);
  if (listing.status === "Closed") return res.json({ data: present(listing) });

  const set = {
    status: "Closed",
    updatedAt: new Date(),
    ...(listing.kind === "shift" && { cancelled: true }),
  };
  await db
    .collection("listings")
    .updateOne({ _id: listing._id }, { $set: set });
  res.json({ data: present({ ...listing, ...set }) });
});

// Removes the listing and its applications; linked shifts become standalone.
router.delete("/:id", guard, async (req, res) => {
  const listing = await getOwnedListing(req.params.id, req.actor);
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      await db
        .collection("applications")
        .deleteMany({ listingId: listing._id }, { session });
      await db
        .collection("listings")
        .updateMany(
          { parentId: listing._id },
          { $unset: { parentId: "" } },
          { session },
        );
      await db
        .collection("listings")
        .deleteOne({ _id: listing._id }, { session });
    });
  } finally {
    await session.endSession();
  }
  res.status(204).end();
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof ApiError)
    return res.status(error.status).json({ message: error.message });
  console.error("Listings request failed:", error.message);
  res
    .status(500)
    .json({ message: "The listing request could not be completed." });
});

export default router;
