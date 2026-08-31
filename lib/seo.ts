export const siteConfig = {
  name: "Dreamora Collections",
  shortName: "Dreamora",
  url:
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "https://dreamoracollections.com",
  defaultTitle: "Premium Bedding & Home Collections | Dreamora Collections",
  titleTemplate: "%s | Dreamora Collections",
  description:
    "Shop premium bedding, home textiles, and curated home essentials from Dreamora Collections with quality craftsmanship, comfort-first design, and dependable delivery across Pakistan.",
  locale: "en-PK",
  currency: "PKR",
  defaultImage:
    "https://res.cloudinary.com/demo/image/upload/v1710000000/dreamora-collections-branding.jpg",
  organization: {
    name: "Dreamora Collections",
    url: "https://dreamoracollections.com",
    logo: "/logo.png",
    sameAs: [],
  },
};

export function buildTitle(title?: string) {
  const base = siteConfig.defaultTitle;
  return title ? `${title} | Dreamora Collections` : base;
}

export function buildDescription(description?: string | null) {
  return description?.trim() || siteConfig.description;
}

export function toAbsoluteUrl(path: string) {
  const base = siteConfig.url.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
