import { crudRouter } from '../lib/crud.js';

// Each resource below becomes a full set of REST routes (see lib/crud.js).
// Only the fields listed here can ever be written from the dashboard.

export const projects = crudRouter({
  table: 'projects',
  fields: {
    title: { type: 'string', required: true, max: 120 },
    description: { type: 'text', required: true, max: 600 },
    image_url: { type: 'url' },
    tags: { type: 'stringArray' },
    link_url: { type: 'url' },
    link_label: { type: 'string', max: 40 },
    year: { type: 'string', max: 20 },
    status: { type: 'enum', values: ['completed', 'in_progress', 'prototype'] },
  },
});

export const certifications = crudRouter({
  table: 'certifications',
  // DATE as text, to avoid timezone shifts
  select: 'id, title, issuer, issued_on::text AS issued_on, image_url, credential_url, position, published, created_at, updated_at',
  fields: {
    title: { type: 'string', required: true, max: 160 },
    issuer: { type: 'string', max: 120 },
    issued_on: { type: 'date' },
    image_url: { type: 'url' },
    credential_url: { type: 'url' },
  },
});

export const skills = crudRouter({
  table: 'skills',
  fields: {
    name: { type: 'string', required: true, max: 60 },
    category: { type: 'string', max: 60 },
    logo_url: { type: 'url' },
  },
});

export const services = crudRouter({
  table: 'services',
  fields: {
    title: { type: 'string', required: true, max: 80 },
    description: { type: 'text', required: true, max: 800 },
    icon_url: { type: 'url' },
  },
});
