import Container from "@/components/ui/container";
import Footer from "@/components/footer";
import ProductGrid from "@/components/store/product-grid";
import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Deals & Offers",
  description:
    "Browse active Dreamora Collections deals on premium bedding and home essentials with limited-time savings.",
  alternates: {
    canonical: "/deals",
  },
  openGraph: {
    title: `Deals & Offers | ${siteConfig.name}`,
    description:
      "Find active deals on premium bedding, home textiles, and everyday essentials from Dreamora Collections.",
    url: `${siteConfig.url}/deals`,
  },
};

const DealsPage = () => {
  return (
    <>
      <Container>
        <div className="py-8 px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold mb-1">Deals &amp; Offers</h1>
          <p className="text-neutral-500 mb-6">Products on sale right now.</p>
          <ProductGrid
            dealsOnly
            emptyMessage="No deals are live right now. Check back soon."
          />
        </div>
      </Container>
      <Footer />
    </>
  );
};

export default DealsPage;
