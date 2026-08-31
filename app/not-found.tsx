import Link from "next/link";
import Footer from "@/components/footer";
import NavBar from "@/components/navbar";
import Container from "@/components/ui/container";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileQuestion } from "lucide-react";

export const metadata = {
  title: "Page Not Found",
  description: "The page you are looking for is not available at Dreamora Collections.",
};

export default function NotFound() {
  return (
    <div className="flex flex-col min-h-screen bg-neutral-50/50">
      <NavBar />
      <main className="flex-1 flex items-center justify-center">
        <Container>
          <div className="mx-auto my-12 max-w-md text-center p-8 sm:p-12 rounded-3xl border border-neutral-200/80 bg-white shadow-card space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center">
              <FileQuestion size={36} />
            </div>
            <span className="inline-block text-xs font-bold uppercase tracking-widest text-neutral-400">
              Error 404
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">
              Page Not Found
            </h1>
            <p className="text-sm text-neutral-500">
              The page you are looking for doesn&apos;t exist or has been moved.
            </p>
            <div className="pt-3">
              <Button asChild size="lg" className="rounded-full gap-2 px-7">
                <Link href="/">
                  <ArrowLeft size={18} />
                  <span>Back to Homepage</span>
                </Link>
              </Button>
            </div>
          </div>
        </Container>
      </main>
      <Footer />
    </div>
  );
}

