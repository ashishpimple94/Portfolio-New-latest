import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { SmoothScroll } from "@/components/smooth-scroll";
import { ContactPage } from "@/components/contact-page";

export const metadata: Metadata = { title: "Contact | Ashish Pimple", description: "Get in touch with Ashish Pimple to discuss your next project." };

export default function Page() {
  return <><a className="skip-link" href="#main">Skip to content</a><SmoothScroll /><Nav standalone /><ContactPage /></>;
}
