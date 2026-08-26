"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { useEffect, useState } from "react";

const Logo = () => {
  const [logoUrl, setLogoUrl] = useState("/logo.png");

  useEffect(() => {
    fetch("/api/settings")
      .then((response) => (response.ok ? response.json() : null))
      .then((settings) => {
        if (settings?.logoUrl) setLogoUrl(settings.logoUrl);
      })
      .catch(() => undefined);
  }, []);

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
