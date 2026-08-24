import Container from "@/components/ui/container";
import Footer from "@/components/footer";
import ProductGrid from "@/components/store/product-grid";

export const metadata = {
  title: "Deals | Kemal Store",
  description: "Products on sale right now at Kemal Store.",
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
