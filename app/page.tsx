import { SmoothScroll } from "@/components/smooth-scroll";
import { Reel } from "@/components/reel";
import { Nav } from "@/components/nav";
import { Hero } from "@/components/hero/hero";
import { Deck } from "@/components/deck/deck";
import { Statement } from "@/components/sections/statement";
import { Identity } from "@/components/sections/identity";
import { WorkIndex } from "@/components/sections/work-index";
import { Services } from "@/components/sections/services";
import { Contact } from "@/components/sections/contact";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SmoothScroll />
      <Reel />
      <Nav />
      <main id="main">
        <Hero />
        <Deck />
        <Statement />
        <Identity />
        <WorkIndex />
        <Services />
      </main>
      <Contact />
    </>
  );
}
