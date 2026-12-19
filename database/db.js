/* =========================================================
   Real State Hub — IndexedDB schema (single source of truth)
   ========================================================= */

export const DB_NAME = 'real_state_hub';
export const DB_VERSION = 1;

export const STORE_SCHEMA = [
  {
    name: 'users',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [
      { name: 'email', keyPath: 'email', unique: true },
      { name: 'role', keyPath: 'role' },
    ],
  },
  {
    name: 'properties',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [
      { name: 'purpose', keyPath: 'purpose' },
      { name: 'type', keyPath: 'type' },
      { name: 'city', keyPath: 'city' },
      { name: 'status', keyPath: 'status' },
      { name: 'agentId', keyPath: 'agentId' },
      { name: 'featured', keyPath: 'featured' },
    ],
  },
  {
    name: 'propertyImages',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [{ name: 'propertyId', keyPath: 'propertyId' }],
  },
  {
    name: 'inquiries',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [
      { name: 'customerId', keyPath: 'customerId' },
      { name: 'agentId', keyPath: 'agentId' },
      { name: 'propertyId', keyPath: 'propertyId' },
      { name: 'status', keyPath: 'status' },
    ],
  },
  {
    name: 'appointments',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [
      { name: 'customerId', keyPath: 'customerId' },
      { name: 'agentId', keyPath: 'agentId' },
      { name: 'propertyId', keyPath: 'propertyId' },
      { name: 'status', keyPath: 'status' },
    ],
  },
  {
    name: 'favorites',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [
      { name: 'customerId', keyPath: 'customerId' },
      { name: 'propertyId', keyPath: 'propertyId' },
    ],
  },
  {
    name: 'agentProfiles',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [{ name: 'userId', keyPath: 'userId', unique: true }],
  },
  {
    name: 'categories',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [{ name: 'name', keyPath: 'name', unique: true }],
  },
  {
    name: 'locations',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [{ name: 'city', keyPath: 'city' }],
  },
  {
    name: 'notifications',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [{ name: 'userId', keyPath: 'userId' }],
  },
  {
    name: 'contactMessages',
    keyPath: 'id',
    autoIncrement: true,
    indexes: [{ name: 'email', keyPath: 'email' }],
  },
];