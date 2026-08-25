Full Stack E-Commerce platform with admin panel and online store within a single project. Stripe is employed for secure and reliable payment transactions, while modern technologies such as Next.js, React, TypeScript, MongoDB, Cloudinary, ShadCN, and Tailwind CSS for user experience, and administrative experience.

## Features

### Admin Panel

#### Dashboard

- **Sales Overview Graph:**
  - Monitor sales growth and trends through interactive graphs.

#### Product Management

- **Add, Edit, and Delete Products:**
  - Efficiently add, update, and remove products from the admin panel.

#### Categories, Sizes, and Billboards

- **Category Management:**
  - Add, edit, or delete product categories.
- **Size Management:**
  - Add, edit, or delete available product sizes.
- **Billboard Management:**
  - Create, customize, or delete billboards for featured products.

#### User Management

- **Role Management:**
  - View registered users and promote/demote administrators (server-validated; guards against removing the last admin or self-demotion).
 
### Store

### Home Page

- **Top Categories Display:**
  - Explore top categories right on the home page for easy navigation.
- **Featured Products Showcase:**
  - Discover highlighted and featured products for an engaging shopping experience.
- **Search Functionality:**
  - Quickly find products using the search bar.

### Shop Page

- **Product Listing:**
  - View all available products in one place.
- **Category Filters:**
  - Narrow down your search using category filters.
- **Price Range Filters:**
  - Set a specific price range for more targeted results.
- **Sorting Options:**
  - Sort products by price (ascending/descending) and view the latest arrivals.
  
### Product Page

- **Product Details:**
  - View detailed information, including images and available sizes.
- **Add to Cart:**
  - Easily add products to your shopping cart for a seamless checkout process.

### Cart Page

- **Review and Edit Cart:**
  - View and modify items in your shopping cart.
- **Proceed to Checkout:**
  - Move seamlessly from the cart to the checkout process.
 

## Technologies Used
- Next.js 14 (App Router)
- React 18 + TypeScript
- Prisma + MongoDB
- Cloudinary (all media)
- Stripe + manual payments (JazzCash / Easypaisa / Bank Transfer)
- Clerk (Google OAuth only) + custom JWT sessions (jose) & bcrypt passwords
- React Query (server state) + Zustand (cart/UI)
- Zod (validation), Nodemailer (OTP / password reset)
- Tailwind CSS + Radix + MUI table + Recharts


## Screenshots

**Admin Panel**

![dashboard](https://github.com/kemalkujovic/domaci_js/assets/107282806/b73aebd7-761d-47b5-b7e2-9363e0dc889b) 

![products(admin)](https://github.com/kemalkujovic/domaci_js/assets/107282806/436f1236-d307-4712-b192-a9aaba7cb1a2) 

![product create](https://github.com/kemalkujovic/domaci_js/assets/107282806/84a15b28-cf4d-46e1-a4d3-a33c189e764d) 

![product edit admin](https://github.com/kemalkujovic/domaci_js/assets/107282806/ada29504-1727-41bb-b9d1-ec7874981815)

![orders](https://github.com/kemalkujovic/domaci_js/assets/107282806/e2150672-6d22-47f2-ad87-0dfb147ccad6)

![billboards](https://github.com/kemalkujovic/domaci_js/assets/107282806/dd30b3bc-ec52-4c36-978e-02952304e1d5)

![categori](https://github.com/kemalkujovic/domaci_js/assets/107282806/fc6f9a74-79c6-4f89-aa5d-1bf10b0e1830)

![sizes](https://github.com/kemalkujovic/domaci_js/assets/107282806/3695c3b9-6730-4d63-8fc6-a0259511c4a4)

![users](https://github.com/kemalkujovic/domaci_js/assets/107282806/9c65db2a-1a08-43a7-bd96-323f5cd3472a)

**Store**

![home](https://github.com/kemalkujovic/domaci_js/assets/107282806/47730120-f708-4b9f-99ce-115cabb37a9e)

![shop](https://github.com/kemalkujovic/domaci_js/assets/107282806/3a033398-304f-40cd-8eb8-90c61037aa19)

![product](https://github.com/kemalkujovic/domaci_js/assets/107282806/4ba4e874-d2be-4c11-97be-7d81b7f97cee)

![cart](https://github.com/kemalkujovic/domaci_js/assets/107282806/83a83ee3-0923-456b-ae59-ab5855dbc5e4)

![featured](https://github.com/kemalkujovic/domaci_js/assets/107282806/ac52016f-0c1c-48fa-8ea4-a5796d0e6b59)


This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

## Production Setup & Deployment

### 1. Prerequisites
- Node.js 18+
- A MongoDB database (Atlas recommended)
- A Cloudinary account (all media — products, billboards, categories, payment proofs)
- *(Optional)* Stripe account (card payments), Clerk app (Google sign-in), SMTP provider (OTP / reset emails)

### 2. Environment variables (`.env.local`)

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | ✅ always | MongoDB connection string (`mongodb+srv://…`). |
| `AUTH_SECRET` | ✅ always | Session-JWT signing secret, **≥ 16 chars**. |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | ✅ for media | Server-only; never exposed to the client. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` | for Google login | Clerk is used **only** as a Google OAuth provider. |
| `STRIPE_API_KEY` | for Stripe | Secret key (`sk_…`). |
| `STRIPE_WEBHOOK_SECRET` | for Stripe | **Must start with `whsec_`** — the webhook is the authoritative payment confirmation. |
| `NEXT_PUBLIC_APP_URL` (or `APP_URL`) | for Stripe | Public base URL for Stripe success/cancel redirects (falls back to `http://localhost:3000`). |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | for email | If unset, OTP/reset codes are logged to the server console (dev only). |
| `ADMIN_EMAILS` | recommended | Comma-separated allowlist; matching emails are promoted to `ADMIN` on signup. |

Manual payment methods (JazzCash / Easypaisa / Bank Transfer) work **without** Stripe.

### 3. Install, migrate, seed

```bash
npm install
npm run prisma:generate      # generate the Prisma client
npm run prisma:push          # sync schema + indexes to MongoDB
npm run seed                 # seed default payment methods + delivery charges (idempotent)
```

### 4. Validate configuration before deploy

```bash
npm run check:env
```

Fails (exit 1) on missing core vars or a mis-typed `STRIPE_WEBHOOK_SECRET`; warns on partial config. Wire it into CI ahead of `npm run build`.

### 5. Build & run

```bash
npm run build
npm run start
```

### 6. Stripe webhook

Point a Stripe webhook at `POST /api/webhook` for `checkout.session.completed` and `checkout.session.expired`, and set `STRIPE_WEBHOOK_SECRET` to that endpoint's signing secret (`whsec_…`). Locally: `stripe listen --forward-to localhost:3000/api/webhook`. The success URL is never trusted — the webhook is the sole confirmation.

### 7. First admin

Add the admin's email to `ADMIN_EMAILS` before they sign up, or promote an existing user directly in the database (`role = "ADMIN"`).

## Learn More (Next.js)

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
