# Dreamora Collections — Next.js E-commerce

A premium e-commerce platform for Dreamora Collections, a home-textile brand selling bedding and home lifestyle products — built with Next.js and Prisma over MongoDB, with Clerk authentication, Stripe payments, Cloudinary image handling and an automated test suite.

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Clerk](https://img.shields.io/badge/Clerk-6C47FF?style=for-the-badge&logo=clerk&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=for-the-badge&logo=stripe&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

**Live:** https://dreamoracollection.vercel.app

> This is the Next.js build of Dreamora. The MERN monorepo build lives in the `Dreamora-Collections` repository, and the 3D storefront experiment in `3D-website`.

## How it fits together

```mermaid
flowchart LR
    C["Customer"] --> NX["Next.js app<br/>app/ + components/"]
    NX --> CK["Clerk<br/>authentication"]
    NX --> PR["Prisma data layer"]
    PR --> DB[("MongoDB")]
    NX --> ST["Stripe<br/>checkout"]
    NX --> CL["Cloudinary<br/>product images"]
```

## Tech stack

| Technology | Role in this system |
|---|---|
| Next.js (App Router) + TypeScript | Storefront pages, routing and server-side data flow |
| Prisma | Type-safe data layer — the schema in `prisma/` is the single definition of the catalogue and order data |
| MongoDB | Product catalogue, orders and customer data, accessed through Prisma |
| Clerk | Customer authentication — sign-up, sign-in and sessions without hand-rolled password logic |
| Stripe | Card payments at checkout |
| Cloudinary | Product imagery — files in Cloudinary, URLs in the database |
| Vitest | Automated test suite (`tests/`) |
| Tailwind CSS | Storefront styling |

## Features

| Area | What is included |
|---|---|
| Catalogue | Product categories and product detail pages |
| Cart & checkout | Cart flow with Stripe payments |
| Accounts | Customer sign-in and sessions via Clerk |
| Images | Product imagery served through Cloudinary |
| Data | Prisma schema and data layer over MongoDB |
| Quality | Automated tests with Vitest (`tests/`) |

## Project structure

| Path | What lives there |
|---|---|
| `app/` | Routes and pages (App Router) |
| `components/` | UI components |
| `lib/`, `hooks/`, `providers/` | Data helpers, hooks and app providers |
| `prisma/` | Schema and data layer |
| `config/`, `scripts/` | Configuration and maintenance scripts |
| `tests/` | Vitest test suite |

## Running locally

1. Clone the repository and install dependencies.
2. Copy `.env.example` to `.env` and fill in the database, Clerk, Stripe and Cloudinary values.
3. Run the Prisma generate/push commands from `package.json`.
4. Start the dev server.
