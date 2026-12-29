"use client";

import { useEffect } from "react";

export default function HomeAnimation() {
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (motion.matches || !("IntersectionObserver" in window)) {
      return;
    }

    const elements = document.querySelectorAll(
      ".edge-home .home-section-heading, .edge-home .home-feature"
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove("home-reveal-pending");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    elements.forEach((element) => {
      const rect = element.getBoundingClientRect();

      // Do not hide content that is already visible on screen.
      if (rect.top >= window.innerHeight) {
        element.classList.add("home-reveal-pending");
        observer.observe(element);
      }
    });

    return () => {
      observer.disconnect();
      elements.forEach((element) => {
        element.classList.remove("home-reveal-pending");
      });
    };
  }, []);

  return null;
}
