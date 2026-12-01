import mongoose from 'mongoose';

const { Schema } = mongoose;
const listingSchema = new Schema({
  kind: { type: String, enum: ['opportunity', 'shift'], required: true },
  organizationId: { type: Schema.Types.ObjectId, ref: 'PublicOrganization', required: true },
  parentId: { type: Schema.Types.ObjectId, ref: 'Listing' },
  status: { type: String, enum: ['Draft', 'Published', 'Closed'], default: 'Draft' },
  closed: Boolean,
  cancelled: Boolean,
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  region: { type: String, required: true, trim: true },
  cause: { type: String, required: true, trim: true },
  location: { type: String, required: true },
  date: { type: Date, required() { return this.kind === 'shift'; } },
  startTime: String,
  endTime: String,
  capacity: { type: Number, min: 0 },
  bring: String,
  signup: { type: String, enum: ['open', 'approval'] }
}, { collection: 'listings', timestamps: true });

listingSchema.index({ status: 1, kind: 1, date: 1, _id: 1 });
listingSchema.index({ organizationId: 1, status: 1, date: 1 });
export const Listing = mongoose.model('Listing', listingSchema);

// Dashboard writes can mark a published record as closed or cancelled independently.
export const publicListingFilter = { status: 'Published', closed: { $ne: true }, cancelled: { $ne: true } };
