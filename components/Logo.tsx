import { getPublicStoreSettings } from "@/lib/services/settings-service";
import Image from "next/image";
import Link from "next/link";
import React from "react";

const Logo = async () => {
  let logoUrl = "/logo.png";
  try {
    const settings = await getPublicStoreSettings();
    if (settings.logoUrl) {
      logoUrl = settings.logoUrl;
    }
  } catch (error) {
    console.error("Failed to load store settings logo:", error);
  }

  return (
    <Link href="/">
      <div className="hover:opacity-75 transition flex items-center">
        <Image
          src={logoUrl}
          alt="Logo"
          height={50}
          width={50}
          style={{
            width: "50px",
            height: "50px",
          }}
          priority
        />
      </div>
    </Link>
  );
};

export default Logo;
