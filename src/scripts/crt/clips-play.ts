// clips-play.ts
/** On the scrolling page, play each clip only while it is on screen. */
export function playClips() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const watch = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      const v = target as HTMLVideoElement;
      if (isIntersecting) v.play().catch(() => {}); else v.pause();
    }
  }, { threshold: 0.4 });
  document.querySelectorAll<HTMLVideoElement>('.phone video').forEach((v) => watch.observe(v));
}
