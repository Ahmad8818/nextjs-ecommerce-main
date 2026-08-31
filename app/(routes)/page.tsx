import type { Metadata } from "next";
import CarouselFeatured from "@/components/CarouselFeatured";
import { CarouselSpacing } from "@/components/CarouselSpacing";
import DealsSection from "@/components/deals-section";
import Footer from "@/components/footer";
import HeroSlider, { HeroSlide } from "@/components/hero-slider";
import TitleHeader from "@/components/title-header";
import Container from "@/components/ui/container";
import { siteConfig } from "@/config/site";
import { listCategories, listBillboards } from "@/lib/services/catalog-service";
import { listProducts } from "@/lib/services/product-service";
import { getLiveDeals } from "@/lib/services/deal-service";
import type { Deal } from "@/types";
import HomeProductSection from "@/components/store/home-product-section";

export const metadata: Metadata = {
  title: "Premium Bedding & Home Collections",
  description:
    "Discover premium bedding, home textiles, and comfort-first essentials from Dreamora Collections with quality craftsmanship and curated collections for modern homes in Pakistan.",
  alternates: {
    canonical: "/",
  },
};

// Rendered per-request so fresh catalog/deals show without a rebuild. Data is
// read DIRECTLY through the service layer (no self-HTTP), so SSR works
// regardless of NEXT_PUBLIC_API_URL.
export const dynamic = "force-dynamic";

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

const HomePage = async () => {
  const [categories, billboards, featuredPage, rawDeals] = await Promise.all([
    safe(listCategories(true), [] as Awaited<ReturnType<typeof listCategories>>),
    safe(listBillboards(true), [] as Awaited<ReturnType<typeof listBillboards>>),
    safe(listProducts({ limit: 9, featured: true, dealsOnly: undefined }), {
      items: [],
      nextCursor: null,
      hasMore: false,
    } as Awaited<ReturnType<typeof listProducts>>),
    safe(getLiveDeals(), [] as Awaited<ReturnType<typeof getLiveDeals>>),
  ]);

  const categoryById = new Map<string, (typeof categories)[number]>();
  categories.forEach((c) => categoryById.set(c.id, c));

  const slides: HeroSlide[] = billboards.map((b) => {
    const cat = b.categoryId ? categoryById.get(b.categoryId) : undefined;
    return {
      id: b.id,
      imageURL: b.imageURL,
      href: cat ? `/shop/${cat.category}` : "/shop",
      label: cat ? cat.category : null,
    };
  });

  // Map Prisma deals → client Deal shape (Date → ISO string) for DealsSection.
  const deals: Deal[] = rawDeals.map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description,
    image: d.image,
    type: d.type,
    value: d.value,
    targetType: d.targetType,
    productIds: d.productIds,
    categoryIds: d.categoryIds,
    buyX: d.buyX,
    getY: d.getY,
    startAt: d.startAt.toISOString(),
    endAt: d.endAt.toISOString(),
    active: d.active,
  }));

  const featuredProducts = featuredPage.items;

  return (
    <>
      <Container>
        <HeroSlider slides={slides} />
      </Container>

      {categories.length > 0 && (
        <>
          <TitleHeader title="Top Category" url="/shop" />
          <CarouselSpacing data={categories} />
        </>
      )}

      {deals.length > 0 && (
        <div className="mt-6">
          <TitleHeader title="Deals & Offers" url="/deals" />
          <DealsSection data={deals} />
        </div>
      )}

      {featuredProducts.length > 0 && (
        <div className="mb-24 mt-6">
          <TitleHeader title="Featured Products" url="/featured" />
          <CarouselFeatured data={featuredProducts} />
        </div>
      )}

      <HomeProductSection />

      <Footer />
    </>
  );
};

export default HomePage;
