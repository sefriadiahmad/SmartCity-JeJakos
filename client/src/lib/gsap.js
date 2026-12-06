import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { SplitText } from 'gsap/SplitText';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

// Register GSAP plugins once at module load
gsap.registerPlugin(useGSAP, ScrollTrigger, Flip, SplitText, ScrollToPlugin);

gsap.defaults({
  duration: 0.55,
  ease: 'power3.out',
});

export const JK_MOTION = {
  durationFast: 0.18,
  durationStandard: 0.3,
  durationEnter: 0.52,
  easeStandard: [0.22, 0.61, 0.36, 1],
  spring: {
    type: 'spring',
    stiffness: 360,
    damping: 32,
    mass: 0.9,
  },
  springSnappy: {
    type: 'spring',
    stiffness: 420,
    damping: 34,
    mass: 0.8,
  },
};

export const MM_QUERIES = {
  isDesktop: '(min-width: 1024px)',
  isTablet: '(min-width: 640px) and (max-width: 1023px)',
  isMobile: '(max-width: 639px)',
  finePointer: '(pointer: fine)',
  reduceMotion: '(prefers-reduced-motion: reduce)',
};

export { gsap, useGSAP, ScrollTrigger, Flip, SplitText, ScrollToPlugin };
