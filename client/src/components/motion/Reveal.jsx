import { useRef } from 'react';
import { gsap, useGSAP, MM_QUERIES } from '../../lib/gsap';

/**
 * Scoped GSAP scroll-triggered section reveal.
 * Renders immediately in final state when prefers-reduced-motion is active.
 */
export default function Reveal({
  children,
  className = '',
  y = 14,
  duration = 0.48,
  delay = 0,
  start = 'top 95%',
  as = 'div',
}) {
  const containerRef = useRef(null);
  const Tag = as;

  useGSAP(
    () => {
      const target = containerRef.current;
      if (!target) return;

      const mm = gsap.matchMedia();
      mm.add(MM_QUERIES, (context) => {
        const { reduceMotion } = context.conditions;
        if (reduceMotion) {
          gsap.set(target, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' });
          return;
        }

        gsap.from(target, {
          autoAlpha: 0,
          y,
          duration,
          delay,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: target,
            start,
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: containerRef }
  );

  return (
    <Tag ref={containerRef} className={className}>
      {children}
    </Tag>
  );
}
