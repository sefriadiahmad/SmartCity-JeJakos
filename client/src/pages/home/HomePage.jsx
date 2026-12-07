import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FiAlertTriangle,
  FiArrowDown,
  FiArrowRight,
  FiCheck,
  FiChevronDown,
  FiMapPin,
  FiMessageCircle,
  FiRefreshCw,
  FiSliders,
} from 'react-icons/fi';
import KosFilter from '../../components/kos/KosFilter';
import KosCard from '../../components/kos/KosCard';
import Reveal from '../../components/motion/Reveal';
import api from '../../services/api';
import { gsap, useGSAP, ScrollTrigger, Flip, SplitText, JK_MOTION, MM_QUERIES } from '../../lib/gsap';

import heroJambi from '../../assets/hero-jambi.jpg';
import areaMendalo from '../../assets/area-mendalo.jpg';
import areaSungaiDuren from '../../assets/area-sungai-duren.jpg';
import areaTelanaipura from '../../assets/area-telanaipura.jpg';
import areaPasarJambi from '../../assets/area-pasar-jambi.jpg';
import areaKotabaru from '../../assets/area-kotabaru.jpg';
import ownerInterior from '../../assets/owner-interior.jpg';

const QUICK_SEARCHES = [
  {
    label: 'Dekat UNJA Mendalo',
    params: { q: 'Mendalo', campus: 'UNJA Mendalo', lat: -1.614, lng: 103.52, sort: 'nearest' },
  },
  {
    label: 'Dekat UIN STS',
    params: {
      q: 'Sungai Duren',
      campus: 'UIN STS Jambi',
      lat: -1.6065,
      lng: 103.5095,
      sort: 'nearest',
    },
  },
  { label: 'Khusus putri', params: { type: 'putri' } },
  { label: 'Di bawah 700rb', params: { max_price: 700000 } },
];

const JAMBI_AREAS = [
  {
    name: 'Mendalo',
    context: 'Koridor Kampus UNJA',
    note: 'Dekat gerbang utama Universitas Jambi, warung makan, dan akses angkutan mahasiswa.',
    image: areaMendalo,
    lead: true,
    params: { q: 'Mendalo', campus: 'UNJA Mendalo', lat: -1.614, lng: 103.52, sort: 'nearest' },
  },
  {
    name: 'Sungai Duren',
    context: 'Sekitar UIN STS Jambi',
    image: areaSungaiDuren,
    params: {
      q: 'Sungai Duren',
      campus: 'UIN STS Jambi',
      lat: -1.6065,
      lng: 103.5095,
      sort: 'nearest',
    },
  },
  {
    name: 'Telanaipura',
    context: 'UNBARI & Perkantoran',
    image: areaTelanaipura,
    params: {
      district: 'Telanaipura',
      campus: 'UNBARI Telanaipura',
      lat: -1.6045,
      lng: 103.593,
      sort: 'nearest',
    },
  },
  {
    name: 'Pasar Jambi',
    context: 'Pusat Kota & WTC',
    image: areaPasarJambi,
    params: {
      district: 'Pasar Jambi',
      campus: 'WTC Pasar Jambi',
      lat: -1.592,
      lng: 103.618,
      sort: 'nearest',
    },
  },
  {
    name: 'Kotabaru',
    context: 'Kawasan Hunian Strategis',
    image: areaKotabaru,
    params: { district: 'Kotabaru' },
  },
];

const FEATURED_TABS = [
  { id: '', label: 'Semua' },
  { id: 'putra', label: 'Putra' },
  { id: 'putri', label: 'Putri' },
  { id: 'campur', label: 'Campur' },
];

const STEPS = [
  {
    number: '01',
    title: 'Tentukan kawasan, kampus, dan anggaran',
    text: 'Saring berdasarkan jarak ke UNJA Mendalo, UIN STS, atau pusat kota, lalu pilih tipe hunian dan batas tarif bulanan.',
    actionLabel: 'Gunakan pencarian di atas',
    actionType: 'scroll',
    actionTarget: '#cari-kos',
  },
  {
    number: '02',
    title: 'Bandingkan kamar dan posisi di peta',
    text: 'Periksa foto kamar, daftar fasilitas, ketersediaan unit, serta jarak riil ke kampus pada tampilan split peta dan daftar.',
    actionLabel: 'Buka peta pencarian kos',
    actionType: 'route',
    actionTarget: '/kos',
  },
  {
    number: '03',
    title: 'Hubungi pemilik dan ajukan pemesanan',
    text: 'Pastikan aturan kos lewat fitur Pesan di JeJakos, lalu ajukan pemesanan kamar serta pantau tagihan bulanan dari akun Anda.',
    actionLabel: 'Buat akun pencari',
    actionType: 'route',
    actionTarget: '/register',
  },
];

const OWNER_PILLARS = [
  'Perbarui ketersediaan dan tarif tiap kamar kapan saja',
  'Pantau pesanan masuk serta tagihan bulanan dan QRIS',
  'Balas pertanyaan calon penyewa langsung di ruang Pesan',
];

const CHATBOT_PROMPTS = [
  'Kos dekat UNJA Mendalo',
  'Kos putri ada WiFi & AC',
  'Kos murah budget 600rb',
];

const FAQS = [
  [
    'Apakah saya harus punya akun untuk mencari kos?',
    'Tidak. Anda dapat menelusuri, menyaring, membandingkan seluruh listing publik, hingga berkonsultasi di Tanya JeJakos tanpa masuk akun. Akun diperlukan saat ingin memesan kamar, mengirim pesan ke pemilik, serta menyimpan riwayat dan personalisasi Tanya JeJakos.',
  ],
  [
    'Bagaimana cara mencari kos dekat kampus di Jambi?',
    'Pilih salah satu kartu kawasan di bawah hero atau buka Filter Lanjutan untuk menentukan titik acuan kampus. Hasil akan diurutkan otomatis dari jarak terdekat.',
  ],
  [
    'Bagaimana proses pemesanan kamar dan pembayarannya?',
    'Pilih kamar tersedia di halaman detail kos, ajukan pemesanan, dan tunggu konfirmasi pemilik. Setelah diterima, tagihan dapat dipantau serta dibayar dari menu Tagihan Saya.',
  ],
  [
    'Bagaimana verifikasi listing di JeJakos?',
    'Listing properti yang tampil pada pencarian publik merupakan data kos yang telah disetujui pengelola platform. Anda tetap dianjurkan memeriksa detail kamar dan berdiskusi dengan pemilik sebelum membayar.',
  ],
];

function StepPreviewStage({ activeIndex, onTryFilter }) {
  if (activeIndex === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] pb-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--jk-ink)]">
            <FiSliders className="h-4 w-4 text-[var(--jk-wood-500)]" aria-hidden="true" />
            <span>Pratinjau Filter Lokasi &amp; Anggaran</span>
          </div>
          <span className="rounded-full bg-[var(--jk-sage-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
            Tahap 01
          </span>
        </div>

        <div className="space-y-3 rounded-[14px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[8px] bg-[var(--jk-wood-500)] px-3 py-1.5 text-xs font-bold text-white">
              UNJA Mendalo
            </span>
            <span className="rounded-[8px] border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)]">
              UIN STS Jambi
            </span>
            <span className="rounded-[8px] border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)]">
              UNBARI
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] p-3">
              <span className="block text-[11px] font-semibold text-[var(--jk-muted)]">
                Tipe Hunian
              </span>
              <span className="mt-1 block text-sm font-bold text-[var(--jk-ink)]">
                Khusus Putri
              </span>
            </div>
            <div className="rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] p-3">
              <span className="block text-[11px] font-semibold text-[var(--jk-muted)]">
                Batas Anggaran
              </span>
              <span className="jk-tabular mt-1 block text-sm font-extrabold text-[var(--jk-wood-500)]">
                Maks. Rp 700.000
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['WiFi', 'Kamar Mandi Dalam', 'Parkir Motor'].map((fac) => (
              <span
                key={fac}
                className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--jk-sage-100)] px-2.5 py-1 text-xs font-semibold text-[var(--jk-sage-700)]"
              >
                <FiCheck className="h-3 w-3" aria-hidden="true" />
                <span>{fac}</span>
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onTryFilter({ type: 'putri', max_price: 700000 })}
          className="jk-btn-primary w-full text-xs sm:text-sm"
        >
          Terapkan Contoh Filter Ini ke Pencarian
        </button>
      </div>
    );
  }

  if (activeIndex === 1) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] pb-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--jk-ink)]">
            <FiMapPin className="h-4 w-4 text-[var(--jk-wood-500)]" aria-hidden="true" />
            <span>Pratinjau Split Daftar &amp; Peta</span>
          </div>
          <span className="rounded-full bg-[var(--jk-sage-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
            Tahap 02
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col justify-between rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-[6px] bg-[var(--jk-wood-500)] px-2 py-0.5 text-[10px] font-bold text-white">
                  Putri
                </span>
                <span className="rounded-full bg-[var(--jk-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-success-text)]">
                  Tersedia
                </span>
              </div>
              <p className="mt-2.5 text-sm font-bold text-[var(--jk-ink)]">
                Perbandingan Detail Kamar
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--jk-muted)]">
                Foto kamar, daftar fasilitas, dan harga per periode tampil sejajar dengan posisi peta.
              </p>
            </div>
            <p className="jk-tabular mt-3 border-t border-[var(--jk-cream-300)] pt-2 text-sm font-extrabold text-[var(--jk-wood-500)]">
              Tarif transparan /bulan
            </p>
          </div>

          <div className="relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-3.5">
            <div className="flex items-center justify-between">
              <span className="rounded-[8px] bg-[var(--jk-sage-900)] px-2.5 py-1 text-[10px] font-bold text-[var(--jk-cream-50)]">
                Titik UNJA Mendalo
              </span>
            </div>
            <div className="my-3 flex flex-wrap gap-2">
              <span className="jk-tabular rounded-full border-2 border-[var(--jk-cream-50)] bg-[var(--jk-sage-600)] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                Putra
              </span>
              <span className="jk-tabular rounded-full border-2 border-[var(--jk-cream-50)] bg-[var(--jk-wood-500)] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                Putri
              </span>
              <span className="jk-tabular rounded-full border-2 border-[var(--jk-cream-50)] bg-[var(--jk-ink)] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                Campur
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--jk-sage-700)]">
              Hover kartu otomatis menyorot pin lokasi
            </span>
          </div>
        </div>

        <Link to="/kos" className="jk-btn-secondary w-full text-xs sm:text-sm">
          Buka Halaman Pencarian &amp; Peta
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] pb-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--jk-ink)]">
          <FiMessageCircle className="h-4 w-4 text-[var(--jk-wood-500)]" aria-hidden="true" />
          <span>Pratinjau Alur Pemesanan &amp; Chat</span>
        </div>
        <span className="rounded-full bg-[var(--jk-sage-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
          Tahap 03
        </span>
      </div>

      <div className="space-y-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
        <p className="text-xs font-bold text-[var(--jk-ink)]">Progres status pemesanan</p>
        <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
          <div className="rounded-[10px] bg-[var(--jk-warn-bg)] px-2 py-2 text-[var(--jk-warn-text)]">
            1. Diajukan
          </div>
          <div className="rounded-[10px] bg-[var(--jk-info-bg)] px-2 py-2 text-[var(--jk-info-text)]">
            2. Diterima
          </div>
          <div className="rounded-[10px] bg-[var(--jk-success-bg)] px-2 py-2 text-[var(--jk-success-text)]">
            3. Aktif
          </div>
        </div>
        <div className="rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] p-3 text-xs leading-relaxed text-[var(--jk-ink)]">
          Komunikasi dengan pemilik, rincian kamar, serta riwayat pembayaran tagihan tersimpan rapi di satu akun JeJakos.
        </div>
      </div>

      <Link to="/register" className="jk-btn-primary w-full text-xs sm:text-sm">
        Buat Akun Pencari Sekarang
      </Link>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const [featuredKos, setFeaturedKos] = useState([]);
  const [featuredType, setFeaturedType] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  const pageRef = useRef(null);
  const heroSectionRef = useRef(null);
  const heroBgRef = useRef(null);
  const heroHeadlineRef = useRef(null);
  const areasContainerRef = useRef(null);
  const featuredContainerRef = useRef(null);
  const flipStateRef = useRef(null);
  const stepsSectionRef = useRef(null);
  const chatbotBandRef = useRef(null);

  const fetchFeatured = useCallback(() => {
    setLoading(true);
    setLoadError(false);
    setRetryTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const query = featuredType ? `/kos?limit=4&type=${featuredType}` : '/kos?limit=4';

    api
      .get(query, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setFeaturedKos(res.data?.data || []);
        setLoadError(false);
      })
      .catch((error) => {
        if (!active || error?.code === 'ERR_CANCELED') return;
        setFeaturedKos([]);
        setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [featuredType, retryTick]);

  // Smart Hide FAB when Section 5 (inline Asisten Tanya JeJakos band) is visible on screen
  useEffect(() => {
    const bandEl = chatbotBandRef.current;
    if (!bandEl || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        window.dispatchEvent(
          new CustomEvent('jejakos-fab-visibility', {
            detail: { hidden: entry.isIntersecting },
          })
        );
      },
      { threshold: 0.25 }
    );

    observer.observe(bandEl);
    return () => {
      observer.disconnect();
      window.dispatchEvent(
        new CustomEvent('jejakos-fab-visibility', { detail: { hidden: false } })
      );
    };
  }, []);

  // Refresh ScrollTrigger cleanly after fonts load or viewport resizes so no reveal stays invisible
  useEffect(() => {
    let resizeTimer;
    const handleRefresh = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => ScrollTrigger.refresh(), 160);
    };

    window.addEventListener('resize', handleRefresh, { passive: true });
    document.fonts?.ready?.then(() => ScrollTrigger.refresh());

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleRefresh);
    };
  }, []);

  // GSAP Flip transition when changing Featured category tab
  const handleFeaturedTabChange = (nextType) => {
    if (nextType === featuredType) return;
    if (!shouldReduceMotion && featuredContainerRef.current) {
      const items = featuredContainerRef.current.querySelectorAll('[data-flip-id]');
      if (items.length > 0) {
        flipStateRef.current = Flip.getState(items);
      }
    }
    setLoading(true);
    setFeaturedType(nextType);
  };

  useLayoutEffect(() => {
    if (!flipStateRef.current || loading || shouldReduceMotion) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;
    Flip.from(state, {
      duration: 0.38,
      ease: 'power2.inOut',
      scale: true,
      prune: true,
      clearProps: 'transform',
    });
    ScrollTrigger.refresh();
  }, [featuredKos, loading, shouldReduceMotion]);

  // Orchestrated GSAP choreography: Hero SplitText + Hero photo parallax + Area photo tiles batch
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MM_QUERIES, (context) => {
        const { reduceMotion, isDesktop } = context.conditions;

        if (reduceMotion) {
          gsap.set('.jk-hero-stagger, .jk-area-tile', {
            autoAlpha: 1,
            y: 0,
            clearProps: 'transform,opacity,visibility',
          });
          return;
        }

        const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });

        let splitInstance = null;
        if (heroHeadlineRef.current) {
          splitInstance = SplitText.create(heroHeadlineRef.current, {
            type: 'lines,words',
            mask: 'lines',
            autoSplit: true,
            aria: 'auto',
            onSplit(self) {
              return gsap.from(self.words, {
                yPercent: 108,
                autoAlpha: 0,
                duration: 0.68,
                stagger: 0.032,
                ease: 'power3.out',
                clearProps: 'transform',
              });
            },
          });
        }

        heroTl.from(
          '.jk-hero-stagger',
          {
            autoAlpha: 0,
            y: 20,
            duration: 0.54,
            stagger: 0.08,
            clearProps: 'transform',
          },
          0.16
        );

        if (isDesktop && heroSectionRef.current && heroBgRef.current) {
          gsap.fromTo(
            heroBgRef.current,
            { yPercent: 0, scale: 1.06 },
            {
              yPercent: 14,
              scale: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: heroSectionRef.current,
                start: 'top top',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        }

        if (areasContainerRef.current) {
          const areaTiles = gsap.utils.toArray('.jk-area-tile', areasContainerRef.current);
          if (areaTiles.length > 0) {
            gsap.set(areaTiles, { autoAlpha: 0, y: 16 });
            ScrollTrigger.batch(areaTiles, {
              interval: 0.07,
              batchMax: 5,
              start: 'top 95%',
              once: true,
              onEnter: (batch) =>
                gsap.to(batch, {
                  autoAlpha: 1,
                  y: 0,
                  duration: 0.48,
                  stagger: 0.06,
                  ease: 'power3.out',
                  clearProps: 'transform',
                  overwrite: true,
                }),
            });
          }
        }

        return () => {
          splitInstance?.revert();
        };
      });

      return () => mm.revert();
    },
    { scope: pageRef }
  );

  // Batch reveal for Featured Kos cards once real API data arrives
  useGSAP(
    () => {
      if (loading || featuredKos.length === 0 || !featuredContainerRef.current) return;

      const mm = gsap.matchMedia();
      mm.add(MM_QUERIES, (context) => {
        const { reduceMotion } = context.conditions;
        const cards = gsap.utils.toArray('.jk-featured-item', featuredContainerRef.current);
        if (cards.length === 0) return;

        if (reduceMotion) {
          gsap.set(cards, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' });
          return;
        }

        gsap.set(cards, { autoAlpha: 0, y: 16 });
        ScrollTrigger.batch(cards, {
          interval: 0.07,
          batchMax: 4,
          start: 'top 95%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.48,
              stagger: 0.07,
              ease: 'power3.out',
              clearProps: 'transform',
              overwrite: true,
            }),
        });

        ScrollTrigger.refresh();
      });

      return () => mm.revert();
    },
    { scope: featuredContainerRef, dependencies: [loading, featuredKos] }
  );

  const handleSearch = (filterParams) => {
    const params = new URLSearchParams();
    Object.entries(filterParams).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.append(key, value);
    });
    navigate(`/kos?${params.toString()}`);
  };

  const smoothScrollTo = (selector) => {
    if (shouldReduceMotion) {
      document.querySelector(selector)?.scrollIntoView({ behavior: 'auto' });
      return;
    }
    gsap.to(window, {
      duration: 0.72,
      scrollTo: { y: selector, offsetY: 88 },
      ease: 'power3.inOut',
    });
  };

  const openChatbotWithPrompt = (promptText) => {
    window.dispatchEvent(
      new CustomEvent('open-chatbot', {
        detail: promptText ? { prompt: promptText } : undefined,
      })
    );
  };

  const leadArea = JAMBI_AREAS[0];
  const secondaryAreas = JAMBI_AREAS.slice(1);
  const leadKos = featuredKos[0] || null;
  const secondaryKos = featuredKos.slice(1, 4);

  return (
    <div ref={pageRef} className="flex flex-1 flex-col bg-[var(--jk-cream-50)]">
      {/* 1. Full-Bleed Architectural Hero merging seamlessly with top Navbar */}
      <section
        ref={heroSectionRef}
        className="relative flex min-h-[88dvh] flex-col justify-end overflow-hidden bg-[var(--jk-sage-900)] lg:min-h-[94dvh]"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            ref={heroBgRef}
            src={heroJambi}
            alt=""
            width={1920}
            height={1080}
            fetchPriority="high"
            loading="eager"
            className="h-full w-full object-cover object-[66%_center] sm:object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(31,45,26,0.72) 0%, rgba(31,45,26,0.22) 30%, rgba(31,45,26,0.28) 58%, rgba(31,45,26,0.90) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(31,45,26,0.78) 0%, rgba(31,45,26,0.42) 48%, rgba(31,45,26,0.10) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-end px-4 pb-8 pt-28 sm:px-6 sm:pb-12 sm:pt-36 lg:px-8 lg:pb-14">
          <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="max-w-2xl">
              <h1
                ref={heroHeadlineRef}
                className="jk-display max-w-[14ch] text-[clamp(2.5rem,5.4vw+0.8rem,4.75rem)] font-semibold leading-[1.01] tracking-[-0.03em] text-[#FBF7F0]"
              >
                Temukan kos yang terasa tepat di Jambi.
              </h1>
              <p className="jk-hero-stagger mt-5 max-w-[50ch] text-[15px] leading-[1.68] text-[#E6EEE2] sm:text-base">
                Jelajahi hunian sewa di sekitar kampus dan pusat kota dengan informasi jarak, tarif kamar, fasilitas, dan ulasan penghuni yang terbuka.
              </p>
            </div>

            <button
              type="button"
              onClick={() => smoothScrollTo('#kawasan-jambi')}
              className="jk-hero-stagger hidden min-h-11 items-center gap-2.5 self-end rounded-[10px] border border-[#FBF7F0]/35 bg-[#1F2D1A]/45 px-4 py-2.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#1F2D1A]/75 focus-visible:outline-[#FBF7F0] lg:inline-flex"
            >
              <span>Jelajahi kawasan</span>
              <FiArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div id="cari-kos" className="jk-hero-stagger mt-8 scroll-mt-24 sm:mt-10">
            <KosFilter variant="dock" onSearch={handleSearch} />
          </div>

          <div className="jk-hero-stagger mt-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[#C8D6BC]">Sering dicari:</span>
            {QUICK_SEARCHES.map(({ label, params }) => (
              <button
                key={label}
                type="button"
                onClick={() => handleSearch(params)}
                className="min-h-10 rounded-full border border-[#FBF7F0]/30 bg-[#1F2D1A]/55 px-3.5 py-1.5 text-xs font-semibold text-[#FBF7F0] hover:border-[#E5D2BC] hover:bg-[#2E2218]/80 focus-visible:outline-[#FBF7F0]"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Visual Photo Tiles (Asymmetric 1 + 4 Area Showcase) */}
      <section
        id="kawasan-jambi"
        aria-labelledby="kawasan-heading"
        className="border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20"
      >
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="jk-label mb-1.5">Kawasan hunian Jambi</p>
              <h2
                id="kawasan-heading"
                className="jk-display text-[clamp(1.625rem,2.4vw+0.8rem,2.45rem)] font-semibold leading-[1.12] text-[var(--jk-ink)]"
              >
                Pilih kawasan tujuan Anda lebih dulu
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--jk-muted)]">
              Klik salah satu area untuk langsung menampilkan kos terdekat beserta jarak menuju kampus dan pusat kota.
            </p>
          </Reveal>

          <div
            ref={areasContainerRef}
            className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-12 lg:grid-rows-2"
          >
            {/* Lead photo tile: Mendalo (spans 2 rows on desktop, full width on mobile) */}
            <button
              type="button"
              onClick={() => handleSearch(leadArea.params)}
              className="jk-area-tile group relative col-span-2 aspect-[16/10] overflow-hidden rounded-[18px] border border-[var(--jk-wood-400)]/60 bg-[var(--jk-sage-900)] text-left focus-visible:outline-[var(--jk-wood-500)] lg:col-span-5 lg:row-span-2 lg:aspect-auto lg:min-h-[440px]"
            >
              <img
                src={leadArea.image}
                alt={`Suasana kawasan ${leadArea.name} Jambi`}
                width={900}
                height={1100}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#1F2D1A]/92 via-[#1F2D1A]/35 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <span className="inline-block rounded-full bg-[#FBF7F0]/18 px-3 py-1 text-[11px] font-bold text-[#E5D2BC] backdrop-blur-xs">
                  {leadArea.context}
                </span>
                <h3 className="jk-display mt-2.5 text-2xl font-semibold text-[#FBF7F0] sm:text-3xl">
                  {leadArea.name}
                </h3>
                <p className="mt-1.5 max-w-[36ch] text-xs leading-relaxed text-[#DFE7D7] sm:text-sm">
                  {leadArea.note}
                </p>
                <span className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#E5D2BC] transition-transform duration-200 group-hover:translate-x-1">
                  <span>Lihat kos di Mendalo</span>
                  <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>

            {/* 4 Secondary photo tiles (2x2 on desktop and compact 2x2 on mobile) */}
            {secondaryAreas.map((area) => (
              <button
                key={area.name}
                type="button"
                onClick={() => handleSearch(area.params)}
                className="jk-area-tile group relative col-span-1 aspect-[4/3] overflow-hidden rounded-[16px] border border-[var(--jk-cream-300)] bg-[var(--jk-sage-900)] text-left focus-visible:outline-[var(--jk-wood-500)] lg:col-span-7 lg:aspect-auto lg:min-h-[212px] lg:[&:nth-child(2)]:col-span-4 lg:[&:nth-child(3)]:col-span-3 lg:[&:nth-child(4)]:col-span-3 lg:[&:nth-child(5)]:col-span-4"
              >
                <img
                  src={area.image}
                  alt={`Suasana kawasan ${area.name} Jambi`}
                  width={800}
                  height={500}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#1F2D1A]/94 via-[#1F2D1A]/50 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5">
                  <span className="line-clamp-1 block text-[11px] font-semibold text-[#C8D6BC]">
                    {area.context}
                  </span>
                  <div className="mt-0.5 flex items-center justify-between gap-1.5">
                    <h3 className="jk-display truncate text-base font-semibold leading-tight text-[#FBF7F0] sm:text-xl">
                      {area.name}
                    </h3>
                    <FiArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[#E5D2BC] transition-transform duration-200 group-hover:translate-x-1 sm:h-4 sm:w-4"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Featured Kos: Balanced 1 + 3 Full-Stretch Spread with Live Category Tabs */}
      <section
        aria-labelledby="featured-kos-heading"
        className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
      >
        <Reveal className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end lg:gap-6">
          <div className="min-w-0">
            <p className="jk-label mb-2">Listing tersedia saat ini</p>
            <h2
              id="featured-kos-heading"
              className="jk-display text-[clamp(1.625rem,2.4vw+0.8rem,2.35rem)] font-semibold leading-[1.12] text-[var(--jk-ink)]"
            >
              Pilihan kos aktif di Jambi
            </h2>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3 lg:flex-nowrap">
            {/* Live category filter tabs using Motion shared pill + GSAP Flip */}
            <div
              role="group"
              aria-label="Saring pilihan kos berdasarkan tipe"
              className="inline-flex items-center rounded-[12px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-1 text-xs font-bold"
            >
              {FEATURED_TABS.map((tab) => {
                const active = featuredType === tab.id;
                return (
                  <button
                    key={tab.id || 'all'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleFeaturedTabChange(tab.id)}
                    className={`relative min-h-9 rounded-[9px] px-3 py-1.5 transition-colors ${
                      active
                        ? 'text-[var(--jk-ink)]'
                        : 'text-[var(--jk-sage-700)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="featured-category-pill"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className="absolute inset-0 rounded-[9px] bg-[var(--jk-cream-50)] shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <Link
              to={featuredType ? `/kos?type=${featuredType}` : '/kos'}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-4 py-2 text-xs font-bold text-[var(--jk-ink)] hover:border-[var(--jk-wood-500)] hover:text-[var(--jk-wood-600)] sm:text-sm"
            >
              <span>Lihat semua</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        {loading && (
          <div
            role="status"
            aria-label="Memuat daftar kos pilihan"
            className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_1fr]"
          >
            <span className="sr-only">Memuat daftar kos pilihan...</span>
            <div
              aria-hidden="true"
              className="min-h-[440px] animate-pulse rounded-[18px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
            />
            <div className="grid grid-cols-1 gap-4 lg:grid-rows-3" aria-hidden="true">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="min-h-[136px] animate-pulse rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          </div>
        )}

        {!loading && loadError && (
          <div
            role="alert"
            className="rounded-[18px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-8 text-center"
          >
            <FiAlertTriangle
              className="mx-auto h-6 w-6 text-[var(--jk-danger-text)]"
              aria-hidden="true"
            />
            <p className="mt-3 text-base font-bold text-[var(--jk-ink)]">
              Listing belum dapat dimuat.
            </p>
            <p className="mt-1 text-sm text-[var(--jk-ink-body)]">
              Periksa koneksi server lalu muat ulang daftar kos.
            </p>
            <button type="button" onClick={fetchFeatured} className="jk-btn-primary mt-5 text-sm">
              <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba lagi</span>
            </button>
          </div>
        )}

        {!loading && !loadError && featuredKos.length === 0 && (
          <div
            role="status"
            className="rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center"
          >
            <p className="text-sm font-semibold text-[var(--jk-ink)]">
              {featuredType
                ? `Belum ada listing kos tipe ${featuredType} yang tersedia saat ini.`
                : 'Belum ada kos yang dapat ditampilkan saat ini.'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              {featuredType && (
                <button
                  type="button"
                  onClick={() => handleFeaturedTabChange('')}
                  className="jk-btn-primary text-xs"
                >
                  Tampilkan Semua Tipe
                </button>
              )}
              <Link to="/kos" className="jk-btn-outline text-xs">
                Buka Halaman Pencarian
              </Link>
            </div>
          </div>
        )}

        {!loading && !loadError && leadKos && (
          <div
            ref={featuredContainerRef}
            aria-live="polite"
            className="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_1fr]"
          >
            <div className="jk-featured-item">
              <KosCard kos={leadKos} variant="lead" priority={false} />
            </div>

            {secondaryKos.length > 0 && (
              <div className="grid grid-cols-1 gap-4 lg:grid-rows-3">
                {secondaryKos.map((kos) => (
                  <div key={kos.id} className="jk-featured-item h-full">
                    <KosCard kos={kos} variant="compact" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Interactive Step Showcase (ONLY numbered section 01/02/03, paired with Live UI Preview) */}
      <section
        id="cara-kerja"
        ref={stepsSectionRef}
        className="scroll-mt-24 border-y border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="mx-auto max-w-[1200px]">
          <Reveal className="mb-10 max-w-2xl">
            <p className="jk-label mb-2 text-[var(--jk-sage-700)]">Alur pencarian di JeJakos</p>
            <h2 className="jk-display text-[clamp(1.75rem,2.6vw+0.8rem,2.65rem)] font-semibold leading-[1.1] text-[var(--jk-ink)]">
              Tiga langkah dari rencana ke kamar yang tepat.
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left interactive step selector list */}
            <ol className="space-y-3 lg:col-span-6">
              {STEPS.map((step, idx) => {
                const isActive = activeStepIndex === idx;
                return (
                  <li key={step.number}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveStepIndex(idx)}
                      className={`w-full rounded-[16px] border p-5 text-left transition-all duration-200 sm:p-6 ${
                        isActive
                          ? 'border-[var(--jk-wood-500)] bg-[var(--jk-cream-50)] shadow-[var(--jk-shadow-lift)]'
                          : 'border-[var(--jk-sage-200)] bg-[var(--jk-cream-50)]/65 hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-cream-50)]'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <span
                          className={`jk-tabular inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-xs font-extrabold transition-colors ${
                            isActive
                              ? 'bg-[var(--jk-wood-500)] text-white'
                              : 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
                          }`}
                        >
                          {step.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)] sm:text-xl">
                            {step.title}
                          </h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-[var(--jk-ink-body)]">
                            {step.text}
                          </p>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Right sticky live UI preview stage */}
            <div className="lg:sticky lg:top-24 lg:col-span-6">
              <div className="rounded-[18px] border border-[var(--jk-wood-400)]/65 bg-[var(--jk-cream-50)] p-5 shadow-[var(--jk-shadow-lift)] sm:p-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStepIndex}
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast,
                      ease: JK_MOTION.easeStandard,
                    }}
                  >
                    <StepPreviewStage activeIndex={activeStepIndex} onTryFilter={handleSearch} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Deep Forest Sage Conversational Band (#1F2D1A) with High-Contrast Live Chat Preview & Smart FAB Hide */}
      <section
        ref={chatbotBandRef}
        className="bg-[var(--jk-sage-900)] px-4 py-14 text-[var(--jk-cream-50)] sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold text-[var(--jk-wood-200)]">Asisten Tanya JeJakos</p>
            <h2 className="jk-display mt-2 text-[clamp(1.75rem,2.6vw+0.8rem,2.65rem)] font-semibold leading-[1.12] text-[var(--jk-cream-50)]">
              Ceritakan kebutuhan kos Anda dalam satu kalimat.
            </h2>
            <p className="mt-3 max-w-[48ch] text-sm leading-relaxed text-[var(--jk-sage-200)]">
              Tulis kampus tujuan, fasilitas yang wajib ada, dan kisaran anggaran bulanan. Bisa langsung dicoba tanpa masuk akun—atau masuk untuk riwayat tersimpan dan rekomendasi yang lebih personal.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => openChatbotWithPrompt()}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--jk-wood-500)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--jk-wood-600)] focus-visible:outline-[var(--jk-cream-50)]"
              >
                <FiMessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Buka Tanya JeJakos</span>
              </button>
            </div>
          </div>

          {/* High-contrast cream conversation stage on dark sage */}
          <div className="rounded-[18px] border border-[var(--jk-wood-400)]/50 bg-[var(--jk-cream-50)] p-5 text-[var(--jk-ink)] shadow-[var(--jk-shadow-overlay)] sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] pb-3">
              <div>
                <p className="text-sm font-bold text-[var(--jk-ink)]">Contoh percakapan</p>
                <p className="text-xs text-[var(--jk-muted)]">
                  Klik salah satu pertanyaan di bawah untuk langsung mencoba
                </p>
              </div>
              <span className="rounded-full bg-[var(--jk-sage-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
                Database Resmi
              </span>
            </div>

            {/* Simulated real UI bubble preview */}
            <div className="my-4 space-y-3">
              <div className="flex justify-end">
                <p className="max-w-[85%] rounded-[14px] rounded-tr-[4px] bg-[var(--jk-wood-500)] px-4 py-2.5 text-xs font-medium leading-relaxed text-white sm:text-sm">
                  Cari kos putri dekat UNJA Mendalo yang ada WiFi dan AC, anggaran di bawah 800rb.
                </p>
              </div>
              <div className="flex justify-start">
                <div className="max-w-[90%] rounded-[14px] rounded-tl-[4px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] px-4 py-3 text-xs leading-relaxed text-[var(--jk-ink)] sm:text-sm">
                  <p className="font-semibold">
                    Tanya JeJakos menyaring listing aktif sesuai kriteria kawasan, fasilitas, dan tarif lalu menampilkan kartu kamar beserta tautan detailnya.
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive prompt starters */}
            <div className="border-t border-[var(--jk-cream-300)] pt-4">
              <p className="mb-2.5 text-xs font-bold text-[var(--jk-muted)]">
                Coba tanyakan langsung:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {CHATBOT_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => openChatbotWithPrompt(prompt)}
                    className="group flex min-h-11 items-center justify-between gap-2 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-2 text-left text-xs font-bold text-[var(--jk-ink)] hover:border-[var(--jk-wood-500)] hover:bg-[var(--jk-sage-50)]"
                  >
                    <span className="line-clamp-2">{prompt}</span>
                    <FiArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--jk-wood-500)] transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Mengapa JeJakos: Full-Width Editorial Manifesto + 3-Column Asymmetric Architectural Strip */}
      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <Reveal className="max-w-3xl">
          <p className="jk-label mb-2">Mengapa JeJakos</p>
          <h2 className="jk-display text-[clamp(1.75rem,3vw+0.8rem,2.9rem)] font-semibold leading-[1.1] text-[var(--jk-ink)]">
            Informasi yang biasanya baru ketahuan di lokasi, kini bisa Anda periksa sejak awal.
          </h2>
        </Reveal>

        <Reveal className="mt-10 grid grid-cols-1 gap-8 border-y border-[var(--jk-cream-300)] py-8 lg:grid-cols-[1.35fr_1fr_1fr] lg:gap-0 lg:divide-x lg:divide-[var(--jk-cream-300)]">
          {/* Pillar 1 (wider lead column) */}
          <div className="space-y-3 lg:pr-8">
            <div className="flex flex-wrap gap-1.5">
              {['UNJA Mendalo', 'UIN STS', 'UNBARI', 'WTC Jambi'].map((lm) => (
                <span
                  key={lm}
                  className="rounded-[8px] bg-[var(--jk-sage-50)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-sage-700)]"
                >
                  {lm}
                </span>
              ))}
            </div>
            <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
              Orientasi jarak kampus yang langsung terukur
            </h3>
            <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
              Setiap detail properti menghitung jarak ke titik kampus dan pusat kota di Jambi pada peta interaktif, sehingga waktu tempuh harian lebih mudah diperkirakan.
            </p>
          </div>

          {/* Pillar 2 */}
          <div className="space-y-3 border-t border-[var(--jk-cream-300)] pt-6 lg:border-t-0 lg:px-8 lg:pt-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jk-success-bg)] px-3 py-1 text-xs font-bold text-[var(--jk-success-text)]">
              <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kamar &amp; Tarif Terbuka</span>
            </span>
            <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
              Rincian kamar jelas sebelum survei
            </h3>
            <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
              Cek unit yang masih kosong, tarif sewa bulanan atau tahunan, serta fasilitas utama kos tanpa harus menghubungi satu per satu.
            </p>
          </div>

          {/* Pillar 3 */}
          <div className="space-y-3 border-t border-[var(--jk-cream-300)] pt-6 lg:border-t-0 lg:pl-8 lg:pt-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jk-warn-bg)] px-3 py-1 text-xs font-bold text-[var(--jk-warn-text)]">
              <span>Ulasan Penghuni Aktif</span>
            </span>
            <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
              Rekam jejak dari penyewa nyata
            </h3>
            <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
              Penilaian hanya terbuka bagi akun yang memiliki status sewa aktif pada kos terkait, membantu Anda menimbang kenyamanan lingkungan lebih objektif.
            </p>
          </div>
        </Reveal>
      </section>

      {/* 7. Framed Architectural Owner Showcase with Warm Interior Photography */}
      <section className="px-4 pb-6 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 overflow-hidden rounded-[20px] border border-[var(--jk-wood-400)]/65 bg-[var(--jk-sage-100)] lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7 lg:p-12">
            <p className="jk-label mb-2 text-[var(--jk-sage-700)]">Untuk pemilik kos di Jambi</p>
            <h2 className="jk-display text-[clamp(1.625rem,2.4vw+0.8rem,2.45rem)] font-semibold leading-[1.12] text-[var(--jk-ink)]">
              Pasarkan kamar kosong dan rapikan pengelolaan penghuni.
            </h2>
            <p className="mt-3 max-w-[50ch] text-sm leading-relaxed text-[var(--jk-ink-body)]">
              Buat akun terlebih dahulu lalu ajukan kemitraan pemilik dari halaman profil untuk mulai mengelola properti Anda.
            </p>

            <ul className="mt-5 space-y-2.5">
              {OWNER_PILLARS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm font-medium text-[var(--jk-ink)]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--jk-sage-600)] text-white">
                    <FiCheck className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/register?role=pemilik" className="jk-btn-primary text-sm">
                Daftar Akun Pemilik
              </Link>
              <Link to="/login" className="jk-btn-outline text-sm">
                Sudah Punya Akun
              </Link>
            </div>
          </div>

          <div className="relative min-h-[260px] bg-[var(--jk-sage-900)] lg:col-span-5 lg:min-h-full">
            <img
              src={ownerInterior}
              alt="Interior kamar kos bernuansa hangat cream, kayu jati, dan tanaman hijau"
              width={960}
              height={720}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-4 bottom-4 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)]/94 p-3.5 shadow-[var(--jk-shadow-lift)]">
              <p className="text-xs font-bold text-[var(--jk-ink)]">
                Satu dashboard untuk seluruh kamar
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--jk-muted)]">
                Kelola foto, harga sewa, status kamar, dan tagihan bulanan tanpa pencatatan manual terpisah.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. 2-Column Aligned FAQ (1200px grid, first item open by default) */}
      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:sticky lg:top-28 lg:col-span-4">
            <p className="jk-label mb-2">Pertanyaan umum</p>
            <h2 className="jk-display text-[clamp(1.5rem,2.2vw+0.8rem,2.25rem)] font-semibold leading-[1.15] text-[var(--jk-ink)]">
              Hal yang sering ditanyakan sebelum mulai mencari
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--jk-muted)]">
              Masih punya pertanyaan spesifik soal area atau fasilitas kos di Jambi?
            </p>
            <button
              type="button"
              onClick={() => openChatbotWithPrompt()}
              className="jk-btn-outline mt-5 text-xs sm:text-sm"
            >
              <FiMessageCircle className="h-4 w-4 text-[var(--jk-wood-500)]" aria-hidden="true" />
              <span>Tanyakan di Tanya JeJakos</span>
            </button>
          </Reveal>

          <div className="divide-y divide-[var(--jk-cream-300)] border-y border-[var(--jk-cream-300)] lg:col-span-8">
            {FAQS.map(([question, answer], index) => {
              const isOpen = openFaq === index;
              const panelId = `faq-panel-${index}`;
              return (
                <div key={question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && isOpen) {
                        setOpenFaq(null);
                      }
                    }}
                    className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left text-sm font-bold text-[var(--jk-ink)] hover:text-[var(--jk-wood-500)] sm:text-base"
                  >
                    <span>{question}</span>
                    <FiChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-[var(--jk-wood-500)] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast,
                          ease: JK_MOTION.easeStandard,
                        }}
                        className="pb-5 pr-6 text-sm leading-relaxed text-[var(--jk-ink-body)]"
                      >
                        {answer}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
