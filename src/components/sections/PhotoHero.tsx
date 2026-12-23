import Image from "next/image";
import clsx from "clsx";
import type { ReactNode } from "react";
import { nb } from "@/lib/typography";
import { Container, pageTitle } from "@/components/ui";
import type { CategoryId } from "@/content/types";

/** One room, one light: every service has its own picture from the same series. */
export const scenes: Record<CategoryId, string> = {
  vocal: "/images/scenes/hero.jpg",
  mixing: "/images/scenes/mixing.jpg",
  repertoire: "/images/scenes/repertoire.jpg",
  composition: "/images/scenes/composition.jpg",
  arrangement: "/images/scenes/arrangement.jpg",
  lyrics: "/images/scenes/lyrics.jpg",
  fullProduction: "/images/scenes/fullProduction.jpg",
};

/** Text on the dark side of a photograph. The picture fades into the page's own black, so it never ends in a hard edge. */
export function PhotoHero({ image, alt = "", title, text, above, children, size = "page", as: Title = "h1" }: {
  image: string;
  alt?: string;
  title: string;
  text?: string;
  above?: ReactNode;
  children?: ReactNode;
  size?: "home" | "page" | "band";
  as?: "h1" | "h2";
}) {
  return (
    <section className="inverse relative isolate overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[25rem] -z-10 md:h-auto md:bottom-0 md:left-[24%]">
        <Image src={image} alt={alt} fill preload={size !== "band"} sizes="100vw" className="object-cover object-[78%_50%] md:object-[100%_42%]" />
        <div className="absolute inset-0 hidden bg-linear-to-r from-fg via-fg/60 via-25% to-transparent to-55% md:block" />
        <div className="absolute inset-0 bg-linear-to-t from-fg from-2% to-transparent to-50% md:to-30%" />
        {size !== "band" && <div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-fg/70 to-transparent" />}
      </div>
      <Container
        className={clsx(
          "flex flex-col justify-end pb-10 md:justify-center",
          size === "home" && "pt-[15.5rem] md:min-h-[min(80svh,46rem)] md:pt-28 md:pb-12",
          size === "page" && "pt-[18rem] md:min-h-[34rem] md:pt-28 md:pb-14",
          size === "band" && "pt-[18rem] md:min-h-[34rem] md:py-20",
        )}
      >
        {above}
        <Title className={clsx("max-w-4xl", size === "home" ? "text-[3.2rem] leading-[0.98] max-[359px]:text-[2.75rem] sm:text-7xl lg:text-[clamp(4rem,11vh,6.25rem)]" : pageTitle)}>{nb(title)}</Title>
        {text && <p className="mt-5 max-w-xl text-lg text-pretty text-muted md:text-xl">{nb(text)}</p>}
        {children && <div className="mt-7 md:mt-8">{children}</div>}
      </Container>
    </section>
  );
}
