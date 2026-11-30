import mongoose from 'mongoose';

// Read-side view of the existing users collection. Only explicitly public fields are projected.
export const organizationFields = 'name logoUrl description location publicEmail publicPhone website';
export const organizationRoles = ['organizations', 'organization'];
export const PublicOrganization = mongoose.model('PublicOrganization', new mongoose.Schema({
  role: String, name: String, logoUrl: String, description: String,
  location: String, publicEmail: String, publicPhone: String, website: String
}, { collection: 'users', autoCreate: false }));
