import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FiX } from 'react-icons/fi';
import { JK_MOTION } from '../../lib/gsap';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function AnimatedModal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'max-w-2xl',
  closeOnBackdrop = true,
  hideHeader = false,
  ariaLabel,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = dialog.querySelectorAll(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        dialog.focus();
      }
    }, 30);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="animated-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
          onClick={(e) => {
            if (closeOnBackdrop && e.target === e.currentTarget) {
              onClose?.();
            }
          }}
          className="fixed inset-0 z-[60] flex items-end justify-center bg-[#1F2D1A]/60 p-0 sm:items-center sm:p-4"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={!hideHeader && title ? titleId : undefined}
            aria-label={hideHeader || !title ? ariaLabel || title || 'Dialog' : undefined}
            tabIndex={-1}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: JK_MOTION.easeStandard }
            }
            className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[18px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-[var(--jk-shadow-overlay)] sm:rounded-[18px] ${maxWidthClass}`}
          >
            {!hideHeader && (
              <div className="flex items-start justify-between gap-4 border-b border-[var(--jk-cream-300)] px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  {title && (
                    <h2
                      id={titleId}
                      className="jk-display truncate text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl"
                    >
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="mt-1 text-xs font-medium text-[var(--jk-muted)]">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup dialog"
                  className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-cream-border)] hover:bg-[var(--jk-sage-50)]"
                >
                  <FiX className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

            {footer && (
              <div className="border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-5 py-4 sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
