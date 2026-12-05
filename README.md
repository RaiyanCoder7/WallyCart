# 🛒 WallyCart

WallyCart is a full-stack, health-focused e-commerce app. Shoppers can browse products, preview them, chat with a smart assistant, fill a cart and place orders without registering. An admin area, protected by a secure session cookie, lets the store owner manage orders and products.

**Live demo:** https://wallycart.vercel.app

> Originally built as a React demo for the Walmart Sparkathon hackathon, then rebuilt as a full-stack TypeScript application with a real backend and database.

## Screenshots

### Storefront
![WallyCart home page](docs/home.png)

### Cart and checkout
![WallyCart checkout](docs/checkout.png)

### Admin order management
![WallyCart admin dashboard](docs/admin.png)

## Features

- **Product catalog** with prices, health scores and offers, loaded from MongoDB
- **Product details** page
- **AR-style smart preview** panel and **chatbot assistant** for healthier choices
- **Shopping cart** with quantity management
- **Guest checkout** (no registration) and **order success / tracking** page
- **Secure admin login** using an HttpOnly session cookie
- **Admin dashboard** for order management and status updates
- **Admin product management**
- Responsive layout for desktop and mobile

## Tech Stack

**Frontend:** React 19, TypeScript, Vite, React Router 7, TanStack React Query, Tailwind CSS, React Icons

**Backend:** Node.js, Express 5, TypeScript, Mongoose, Zod

**Database:** MongoDB Atlas

**Security:** Helmet, CORS allowlist with credentials, express-rate-limit, bcrypt password hashing, session cookies stored in MongoDB (connect-mongo)

**Deployment:** Vercel (two projects: frontend and backend)

## Architecture

```
Browser
   │  same-origin request: /api/...
   ▼
Vercel frontend (React SPA)
   │  rewrite: /api/* → backend
   ▼
Vercel backend (Express API)
   │
   ▼
MongoDB Atlas (products, orders, admin_sessions)
```

The frontend and backend live on different domains, and browsers block third-party cookies, which broke admin login at first. The frontend now calls `/api/...` on its own origin, and a Vercel rewrite (`vercel.json`) forwards those requests to the backend. The session cookie therefore counts as first-party and works in every browser.

## Project Structure

```
src/                    # React frontend
├── components/         # Navbar, ProductList, Cart, ChatBot, AROverlay
├── pages/              # Home, Products, ProductDetails, Cart, Checkout,
│                       # OrderSuccess, AdminLogin, AdminDashboard
├── context/  hooks/  layouts/  services/  types/  data/  styles/
server/
└── src/
    ├── config/         # database and session setup
    ├── controllers/    # admin auth, orders, products
    ├── middleware/     # admin authorization
    ├── models/         # Mongoose models: Order, Product
    ├── routes/         # adminRoutes, orderRoutes, productRoutes
    ├── validators/     # Zod request validation
    └── server.ts       # Express app (exported for Vercel)
vercel.json             # /api rewrite + SPA fallback
```

## Getting Started

### Prerequisites

- Node.js 20 or newer
- A MongoDB database (a free MongoDB Atlas cluster works)

### 1. Clone

```bash
git clone https://github.com/RaiyanCoder7/WallyCart.git
cd WallyCart
```

### 2. Backend

```bash
cd server
npm install
```

Create `server/.env` (never commit this file):

```env
MONGODB_URI=<your MongoDB connection string, including the database name>
SESSION_SECRET=<random string, at least 32 characters>
ADMIN_EMAIL=<admin login email, lowercase>
ADMIN_PASSWORD_HASH=<bcrypt hash of the admin password>
ORDER_ADMIN_SECRET=<secret used by admin-only order routes>
PORT=5000
```

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Generate an admin password hash:

```bash
node -e "require('bcryptjs').hash(process.env.PW,12).then(console.log)"
```

(set `PW` to your chosen password first)

Start the API:

```bash
npm run dev
```

### 3. Frontend

In a second terminal, from the repository root:

```bash
npm install
npm run dev
```

The app runs at http://localhost:5173.

### Build

```bash
npm run build            # frontend
cd server && npm run build   # backend
```

## Deployment

- Two Vercel projects: `wallycart` (frontend, repo root) and `wally-cart` (backend, Root Directory `server`).
- Pushes to `main` deploy to Production. Other branches create Preview deployments.
- Preview environments use their own database, admin credentials and session secret, kept separate from Production data.

## Security Notes

- Admin password stored only as a bcrypt hash
- HttpOnly, Secure session cookie stored server-side in MongoDB
- CORS limited to known origins, with credentials enabled
- Helmet security headers, JSON body size limit and rate limiting
- Request validation with Zod
- `.env` files are git-ignored; secrets live only in Vercel and Atlas

## Challenges and Solutions

| Problem | Solution |
|---|---|
| Admin cookie blocked as a third-party cookie (frontend and backend on different domains) | Same-origin API proxy through Vercel rewrites |
| Preview deployments rejected by CORS | Origin allowlist that also accepts this project's HTTPS Preview hostnames |
| Backend crashed on Preview with a missing `SESSION_SECRET` | Scoped environment variables per environment and used a separate Preview database |
| Backend build failed with "No entrypoint found" | Corrected the Vercel Root Directory for the monorepo layout |

## Acknowledgements

- Inspired by Walmart's goal of improving customer experience with AI and AR.
- Created as part of the Walmart Sparkathon Hackathon.