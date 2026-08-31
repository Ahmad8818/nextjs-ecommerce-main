"use client";

interface BillboardProps {
  imageUrl?: string;
}

const Billboard = ({ imageUrl }: BillboardProps) => {
  // Falls back to an env variable for cases where no DB billboard is configured
  const backgroundImage = imageUrl || process.env.NEXT_PUBLIC_BILLBOARD_FALLBACK_URL || "";

  return (
    <div className="p-4 sm:p-6 lg:p-8 rounded-xl overflow-hidden">
      <div
        style={{
          backgroundImage: backgroundImage ? `url(${backgroundImage})` : undefined,
        }}
        className="rounded-xl relative aspect-square md:aspect-[2.4/1] overflow-hidden bg-cover bg-gray-100"
      >
        <div className="h-full w-full flex flex-col justify-center items-center text-center gap-y-8">
          <div className="font-bold text-3xl sm:text-5xl lg:text-6xl sm:max-w-xl max-w-xs">
            Dreamora STORE
          </div>
        </div>
      </div>
    </div>
  );
};

export default Billboard;
