# Dreamora Collections — Next.js E-commerce

A premium e-commerce platform for Dreamora Collections, a home-textile brand selling bedding and home lifestyle products — built with Next.js and Prisma, with payments, image handling and an automated test suite.

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=for-the-badge&logo=stripe&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

> This is the Next.js build of Dreamora. The MERN monorepo build lives in the `Dreamora-Collections` repository.

## How it fits together

```mermaid
flowchart LR
    C["Customer"] --> NX["Next.js app<br/>app/ + components/"]
    NX --> PR["Prisma data layer"]
    PR --> DB[("MongoDB")]
    NX --> ST["Stripe<br/>checkout"]
    NX --> CL["Cloudinary<br/>product images"]
```

## Features

| Area | What is included |
|---|---|
| Catalogue | Product categories and product detail pages |
| Cart & checkout | Cart flow with Stripe payments |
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
2. Copy `.env.example` to `.env` and fill in the database, Stripe and Cloudinary values.
3. Run the Prisma generate/push commands from `package.json`.
4. Start the dev server.
