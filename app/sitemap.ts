import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? "http://localhost:3000";

const baseUrl = siteUrl.replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    db.product.findMany({
      where: { OR: [{ active: true }, { active: null }] },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.category.findMany({
      where: { OR: [{ active: true }, { active: null }] },
      select: { category: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return [
    {
      url: baseUrl,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/shop`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/deals`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/featured`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...categories.map((category) => ({
      url: `${baseUrl}/shop/${encodeURIComponent(category.category)}`,
      lastModified: category.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...products.map((product) => ({
      url: `${baseUrl}/product/${product.id}`,
      lastModified: product.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}