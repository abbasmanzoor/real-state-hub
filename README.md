# Real State Hub — Real Estate Management System

A complete browser-based Real Estate Management System built with **HTML5, CSS3, vanilla JavaScript (ES Modules)** and **IndexedDB**, running on **XAMPP Apache localhost**. No backend language, no external framework, no database server required.

---

## 🏛️ Academic Info

- **Project Type:** Web-Based Real Estate Management System
- **Subject:** Web Technologies — Lab Final Project
- **Frontend:** HTML5, CSS3, JavaScript (ES Modules)
- **Database:** IndexedDB (browser local database)
- **Session:** LocalStorage (non-sensitive fields only)
- **Local Server:** XAMPP Apache (`http://localhost/real-estate-management/`)
- **Development Duration:** 10 Days / 80 Hours
- **Design Theme:** Warm Ivory + Deep Forest + Olive + Brass, 3D embossed surfaces

---

## ✨ Features Overview

### Public Website
- Responsive 3D homepage with search bar, featured listings, agents preview & quick contact
- Property listing page with **search, filters, sorting, pagination**
- Buy & Rent pages with locked purpose filters
- Property details page with gallery, specs, agent card, similar homes
- Real inquiry & visit booking modals (customer login required)
- Agents directory with search & agency info
- Full contact page saving messages to IndexedDB
- 3D flip feature cards (hover / tap)

### Authentication & Sessions
- Register (Customer / Agent only — admin block from public form)
- Login with SHA-256 hashed passwords (never stored in plain text)
- Role-based redirects: Admin → `/admin/`, Agent → `/agent/`, Customer → `/customer/`
- Session stored in LocalStorage without sensitive fields
- Deactivated/deleted users auto-logged out on next page load
- Role & active-status guard on every dashboard page

### Admin Dashboard
- Overview with 8 mini stats + 4 main stats
- **Dynamic 3D SVG charts:** Monthly inquiries, Property status donut, Appointment stats, Agent performance
- Recent listings, recent inquiries, upcoming visits, live activity timeline
- Properties management: add/edit/delete, status, featured, inline agent assignment, pagination
- Agents & Customers management: add/edit/activate/deactivate/delete, search, pagination
- Categories & Locations management: add/edit/delete, usage count, rename cascade, restore defaults
- Inquiries & Appointments: status flow, notes, agent assignment, delete
- Notification bell with live unread badge & popover
- Settings: profile update, password change, database reset/re-seed demo data

### Agent Dashboard
- Overview with personal stats
- My Properties: only assigned listings, status/featured update, edit/delete
- Add Property: publish with up to 6 images, auto-assigned to self
- Inquiries: assigned only, status/notes
- Appointments: approve / reject / complete assigned visits
- Profile: personal info + agency, experience, bio, avatar, password change

### Customer Dashboard
- Overview: saved favorites, inquiries, visits, next visit card, notifications
- Favourites page with search, remove, clear all
- Property details heart button (save/unsave)
- My Inquiries: read-only tracking with agent notes
- Appointments: own visits, cancel pending requests
- Profile: personal info, avatar, password change

### Notifications & Activity
- Auto-generated notifications for agent/admin on new inquiries & visits
- Notifications for customers on status changes
- Topbar bell with unread badge + popover + Mark all read

### Security & Validation
- XSS protection (HTML strip + escapeHtml on all renders)
- Safe URL blocking (`javascript:`, `file://`, `C:\`)
- Image MIME + size validation (JPG/PNG/WebP, max 5 MB)
- Ownership checks (agent only own property/inquiry/appointment)
- Customer can cancel only own pending visits
- Admin-only registration route blocked
- Future-date & valid-time validation for appointments
- Duplicate pending visit guard

### Automation QA
- `qa-test.html` — 12 automated checks against IndexedDB, hashing, session privacy, validators, XSS, URLs, images, ownership, CRUD

---

## 🧰 Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 | Structure & forms |
| CSS3 (custom properties, gradients, 3D shadows) | 3D UI design, responsive |
| JavaScript ES Modules | App logic, state, routing, validation |
| IndexedDB | 11 object stores, full offline CRUD |
| LocalStorage | Session (safe fields) + small preferences |
| XAMPP Apache | Localhost server |
| Google Fonts (Fraunces + Plus Jakarta Sans) | Typography |
| Unsplash + pravatar | Real image assets |
| Inline SVG (no external icon lib) | 3D extruded icons & charts |

**No** React, Vue, Angular, TypeScript, PHP, Node, Express, MySQL, Tailwind, Bootstrap, jQuery, Chart.js or any external JS library.

---

## 📂 Project Structure
real-estate-management/
├── index.html
├── properties.html
├── property-details.html
├── buy.html
├── rent.html
├── agents.html
├── contact.html
├── login.html
├── register.html
├── 404.html
├── qa-test.html
├── README.md
├── DEMO-GUIDE.md
│
├── admin/
│ ├── index.html
│ ├── properties.html
│ ├── add-property.html
│ ├── agents.html
│ ├── customers.html
│ ├── inquiries.html
│ ├── appointments.html
│ ├── categories.html
│ ├── locations.html
│ └── settings.html
│
├── agent/
│ ├── index.html
│ ├── properties.html
│ ├── add-property.html
│ ├── inquiries.html
│ ├── appointments.html
│ └── profile.html
│
├── customer/
│ ├── index.html
│ ├── favorites.html
│ ├── inquiries.html
│ ├── appointments.html
│ └── profile.html
│
├── assets/
│ ├── css/
│ │ ├── style.css
│ │ ├── dashboard.css
│ │ ├── forms.css
│ │ ├── bookings.css
│ │ ├── charts.css
│ │ ├── qa.css
│ │ └── responsive.css
│ ├── js/
│ │ ├── database.js
│ │ ├── auth.js
│ │ ├── validation.js
│ │ ├── security.js
│ │ ├── ui.js
│ │ ├── properties.js
│ │ ├── favorites.js
│ │ ├── public-shell.js
│ │ ├── main.js
│ │ ├── search.js
│ │ ├── agents.js
│ │ ├── contact.js
│ │ ├── property-details.js
│ │ ├── booking.js
│ │ ├── bookings-common.js
│ │ ├── dashboard.js
│ │ ├── notifications.js
│ │ ├── charts.js
│ │ ├── admin.js
│ │ ├── admin-users.js
│ │ ├── admin-taxonomy.js
│ │ ├── property-manager.js
│ │ ├── property-form.js
│ │ ├── agent.js
│ │ ├── customer.js
│ │ ├── inquiries.js
│ │ ├── appointments.js
│ │ ├── profile.js
│ │ └── qa-runner.js
│ └── images/
│ ├── favicon.svg
│ ├── properties/
│ ├── agents/
│ └── website/
│
└── database/
├── db.js (schema: 11 object stores + indexes)
└── seed.js (demo accounts, properties, categories, locations)

---

## 🗄️ IndexedDB Database

**Database name:** `real_state_hub` (version 1)

| Object Store | Purpose | Key / Index |
|---|---|---|
| `users` | Admin, Agent, Customer accounts | id, email(unique), role |
| `properties` | Property info + images array | id, purpose, type, city, status, agentId, featured |
| `propertyImages` | Uploaded image records | id, propertyId |
| `inquiries` | Customer property inquiries | id, customerId, agentId, propertyId, status |
| `appointments` | Visit bookings | id, customerId, agentId, propertyId, status |
| `favorites` | Saved properties | id, customerId, propertyId |
| `agentProfiles` | Agency, experience, bio | id, userId(unique) |
| `categories` | Property types | id, name(unique) |
| `locations` | City + area pairs | id, city |
| `notifications` | User notifications | id, userId |
| `contactMessages` | Contact page messages | id, email |

---

## 🔐 Demo Accounts

| Role | Email | Password | Dashboard URL |
|---|---|---|---|
| Admin | `admin@realstatehub.com` | `Admin@123` | `/admin/index.html` |
| Agent | `agent@realstatehub.com` | `Agent@123` | `/agent/index.html` |
| Customer | `customer@realstatehub.com` | `Customer@123` | `/customer/index.html` |

Additional seeded agents: `hina@realstatehub.com`, `usman@realstatehub.com` (password `Agent@123`).

> **Note:** This is a local academic project. Client-side password hashing, IndexedDB and localStorage are used for demonstration and do **not** provide production-grade authentication or security.

---

## ⚙️ Local Setup (XAMPP)

1. Place project folder inside XAMPP `htdocs`:
2. Open **XAMPP Control Panel** → **Apache** → **Start**.
3. Open browser:http://localhost/real-estate-management/

4. Demo data is auto-seeded on first load. If needed, log in as Admin → **Settings** → **Reset & re-seed demo data**.
5. Hard refresh (`Ctrl + Shift + R`) if any file cache issue.

**Data is browser-specific:** Each browser maintains its own IndexedDB. Clearing site data resets the app.

---

## 🧪 Quality Assurance

Open:http://localhost/real-estate-management/qa-test.html

12 automated checks run — expected result: **Total 12 · Passed 12 · Failed 0**.

---

## 🎯 Scope Boundaries

**Included (Must/Should Have):**
- Auth, role dashboards, property CRUD, image uploads, public site, search/filters, admin analytics, agents/customers, inquiry workflow, appointment booking, favorites, categories/locations, notifications, responsive design

**Postponed (Optional / Out of Scope):**
- Payment gateway, rent collection, lease management, mortgage calculator, live chat, reviews/ratings, PDF export, advanced reporting

---

## 📜 License

Academic lab project — for educational use only.
