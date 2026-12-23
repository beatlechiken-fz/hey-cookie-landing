"use client";

import Image from "next/image";
import AppBar from "@/core/components/app-bar/AppBar";
import HeroSplash from "./HeroSplash";
import { Link } from "@/i18n/navigation";

export default function Hero() {
  return (
    <section className="relative overflow-x-hidden">
      {/* ------------------ APP BAR ------------------ */}
      <div className="relative z-99999">
        <div className="flex h-[60px] md:h-[70px]">
          <div className="relative w-[100px] h-[86px] ml-2 md:ml-8 md:-mt-1 overflow-visible">
            <Link href="/">
              <Image
                src="/img/hey-cookie-logo-opacity.webp" unoptimized
                alt="Hey Cookie"
                width={100}
                height={100}
                className="absolute cursor-pointer"
              />
            </Link>
          </div>

          <AppBar />
        </div>
      </div>

      <HeroSplash />

      <svg
        viewBox="0 0 1440 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute bottom-0 left-0 w-full h-[70px] md:h-[110px] z-20 pointer-events-none"
      >
        <path
          d="
            M0,80
            C120,40 240,120 360,80
            C480,40 600,120 720,80
            C840,40 960,120 1080,80
            C1200,40 1320,120 1440,80
            L1440,140
            L0,140
            Z
          "
          fill="#FAF3E0"
        />
      </svg>
    </section>
  );
}
