/* =========================================================
   Demo seed data (Day 1) — runs only when DB has no users
   Real images: Unsplash direct URLs + pravatar avatars
   ========================================================= */

import { add, count } from '../assets/js/database.js';
import { hashPassword } from '../assets/js/auth.js';

const photo = (id, w = 900) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
const face = (n) => `https://i.pravatar.cc/160?img=${n}`;

const DAY = 86400000;
const NOW = Date.now();

export async function seedIfEmpty() {
  const existing = await count('users');
  if (existing > 0) return false;

  /* ---------- users ---------- */
  const demoUsers = [
    { name: 'Ayesha Malik', email: 'admin@realstatehub.com', phone: '+92 300 1234567', role: 'admin', avatar: face(47) },
    { name: 'Bilal Ahmed', email: 'agent@realstatehub.com', phone: '+92 301 2345678', role: 'agent', avatar: face(12) },
    { name: 'Sara Khan', email: 'customer@realstatehub.com', phone: '+92 302 3456789', role: 'customer', avatar: face(32) },
    { name: 'Hina Raza', email: 'hina@realstatehub.com', phone: '+92 303 4567890', role: 'agent', avatar: face(45) },
    { name: 'Usman Tariq', email: 'usman@realstatehub.com', phone: '+92 304 5678901', role: 'agent', avatar: face(60) },
  ];

  const passwords = { admin: 'Admin@123', agent: 'Agent@123', customer: 'Customer@123' };
  const userIds = {};

  for (const user of demoUsers) {
    const id = await add('users', {
      ...user,
      passwordHash: await hashPassword(passwords[user.role]),
      active: true,
      createdAt: NOW,
    });
    userIds[user.email] = id;
  }

  const bilal = userIds['agent@realstatehub.com'];
  const hina = userIds['hina@realstatehub.com'];
  const usman = userIds['usman@realstatehub.com'];
  const customer = userIds['customer@realstatehub.com'];

  /* ---------- agent profiles ---------- */
  await add('agentProfiles', {
    userId: bilal, agency: 'Olive & Stone Realty', rating: 4.9, experience: '7 years',
    bio: 'Specialises in DHA and Gulberg residential sales.', createdAt: NOW,
  });
  await add('agentProfiles', {
    userId: hina, agency: 'Harbour Keys', rating: 4.7, experience: '5 years',
    bio: 'Karachi apartments, penthouses and seaside lofts.', createdAt: NOW,
  });
  await add('agentProfiles', {
    userId: usman, agency: 'Northline Estates', rating: 4.8, experience: '6 years',
    bio: 'Islamabad and hill-station family homes.', createdAt: NOW,
  });

  /* ---------- categories ---------- */
  for (const name of ['Villa', 'House', 'Apartment', 'Penthouse', 'Plot', 'Commercial']) {
    await add('categories', { name, createdAt: NOW });
  }

  /* ---------- locations ---------- */
  const locations = [
    ['Lahore', 'DHA Phase 6'],
    ['Lahore', 'Gulberg III'],
    ['Lahore', 'Bahria Orchard'],
    ['Karachi', 'Clifton Block 5'],
    ['Karachi', 'Emaar Oceanfront'],
    ['Islamabad', 'Bahria Town Phase 4'],
    ['Islamabad', 'F-7'],
    ['Murree', 'Kashmir Point'],
  ];
  for (const [city, area] of locations) {
    await add('locations', { city, area, createdAt: NOW });
  }

  /* ---------- properties ---------- */
  const propertySeeds = [
    {
      title: 'The Olive Grove Villa',
      description: 'A calm corner villa with mature olive trees, a shaded courtyard and a wide family lounge.',
      price: 48500000, purpose: 'sale', type: 'Villa',
      city: 'Lahore', area: 'DHA Phase 6', address: 'Street 12, Sector F, DHA Phase 6',
      areaSize: 4200, areaUnit: 'sqft', bedrooms: 4, bathrooms: 5,
      images: [photo('1600596542815-ffad4c1539a9'), photo('1600607687939-ce8a6c25118c')],
      status: 'available', featured: true, agentId: bilal,
    },
    {
      title: 'Skyline Glass Residence',
      description: 'Floor-to-ceiling glass, city views from every room and a private lift lobby.',
      price: 32000000, purpose: 'sale', type: 'Apartment',
      city: 'Karachi', area: 'Clifton Block 5', address: 'Marine Drive, Clifton Block 5',
      areaSize: 2100, areaUnit: 'sqft', bedrooms: 3, bathrooms: 3,
      images: [photo('1600585154340-be6161a56a0c'), photo('1502672260266-1c1ef2d93688')],
      status: 'available', featured: true, agentId: hina,
    },
    {
      title: 'Brasswood Family Home',
      description: 'A wide, warm family home on a quiet street with a covered porch and large kitchen.',
      price: 285000, purpose: 'rent', type: 'House',
      city: 'Islamabad', area: 'Bahria Town Phase 4', address: 'Street 4, Bahria Town Phase 4',
      areaSize: 3600, areaUnit: 'sqft', bedrooms: 5, bathrooms: 4,
      images: [photo('1568605114967-8130f3a36994'), photo('1600585154526-990dced4db0d')],
      status: 'available', featured: true, agentId: usman,
    },
    {
      title: 'Marble Court Penthouse',
      description: 'Top-floor penthouse with a private terrace, marble floors and a quiet study corner.',
      price: 165000, purpose: 'rent', type: 'Penthouse',
      city: 'Lahore', area: 'Gulberg III', address: 'Main Boulevard, Gulberg III',
      areaSize: 1500, areaUnit: 'sqft', bedrooms: 2, bathrooms: 2,
      images: [photo('1600566753086-00f18fb6b3ea'), photo('1600210492486-724fe5c67fb0')],
      status: 'available', featured: true, agentId: bilal,
    },
    {
      title: 'Cedar Lane Cottage',
      description: 'A hillside retreat with wooden ceilings, a stone fireplace and pine views.',
      price: 19000000, purpose: 'sale', type: 'House',
      city: 'Murree', area: 'Kashmir Point', address: 'Cedar Lane, Kashmir Point',
      areaSize: 1800, areaUnit: 'sqft', bedrooms: 3, bathrooms: 2,
      images: [photo('1570129477492-45c003edd2be'), photo('1512917774080-9991f1c4c750')],
      status: 'available', featured: true, agentId: hina,
    },
    {
      title: 'Harbour View Loft',
      description: 'Compact loft living with sea breeze, a shared rooftop garden and 24/7 security.',
      price: 120000, purpose: 'rent', type: 'Apartment',
      city: 'Karachi', area: 'Emaar Oceanfront', address: 'Emaar Oceanfront, Block 4',
      areaSize: 1350, areaUnit: 'sqft', bedrooms: 2, bathrooms: 2,
      images: [photo('1600047509807-ba8f99d2cdde'), photo('1600607687920-4e2a09cf159d')],
      status: 'available', featured: true, agentId: usman,
    },
  ];

  const propertyIds = [];
  for (let i = 0; i < propertySeeds.length; i += 1) {
    const id = await add('properties', {
      ...propertySeeds[i],
      createdAt: NOW - i * DAY,
      updatedAt: NOW - i * DAY,
    });
    propertyIds.push(id);
  }

  /* ---------- customer activity ---------- */
  await add('inquiries', {
    propertyId: propertyIds[0], customerId: customer, agentId: bilal,
    name: 'Sara Khan', email: 'customer@realstatehub.com', phone: '+92 302 3456789',
    message: 'Is the courtyard side of the villa facing east?',
    status: 'new', notes: '', createdAt: NOW - DAY,
  });

  await add('inquiries', {
    propertyId: propertyIds[3], customerId: customer, agentId: bilal,
    name: 'Sara Khan', email: 'customer@realstatehub.com', phone: '+92 302 3456789',
    message: 'Can the penthouse be rented for 11 months?',
    status: 'contacted', notes: 'Called customer, will confirm lease length.', createdAt: NOW - 2 * DAY,
  });

  await add('appointments', {
    propertyId: propertyIds[0], customerId: customer, agentId: bilal,
    date: new Date(NOW + 3 * DAY).toISOString().slice(0, 10),
    time: '16:00', status: 'pending', createdAt: NOW - DAY,
  });

  await add('appointments', {
    propertyId: propertyIds[2], customerId: customer, agentId: usman,
    date: new Date(NOW + 6 * DAY).toISOString().slice(0, 10),
    time: '11:30', status: 'approved', createdAt: NOW - 3 * DAY,
  });

  await add('favorites', {
    customerId: customer, propertyId: propertyIds[0], createdAt: NOW - DAY,
  });

  await add('notifications', {
    userId: customer, title: 'Visit approved',
    message: 'Your visit to Brasswood Family Home is confirmed for 11:30 AM.',
    read: false, createdAt: NOW - 2 * DAY,
  });

  await add('notifications', {
    userId: customer, title: 'New reply from Bilal Ahmed',
    message: 'Your question about The Olive Grove Villa has been answered.',
    read: false, createdAt: NOW - DAY,
  });

  return true;
}