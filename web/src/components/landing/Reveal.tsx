"use client";

import { useEffect } from "react";

/**
 * Scroll reveal for `[data-reveal]` blocks. Content stays visible in the server HTML (crawlers, no JS, reduced
 * motion); only after hydration does `html.reveal-ready` hide blocks that have not been scrolled into view yet
 * (see globals.css). Blocks already on screen are marked first, so nothing above the fold flickers.
 */
export function Reveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const items = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    const show = (element: Element) => element.setAttribute("data-revealed", "");
    for (const item of items) if (item.getBoundingClientRect().top < window.innerHeight) show(item);

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        show(entry.target);
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (const item of items) if (!item.hasAttribute("data-revealed")) observer.observe(item);
    document.documentElement.classList.add("reveal-ready");
    return () => { observer.disconnect(); document.documentElement.classList.remove("reveal-ready"); };
  }, []);
  return null;
}
