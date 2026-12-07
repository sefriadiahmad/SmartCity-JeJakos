import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiBookOpen,
  FiMapPin,
  FiHome,
  FiShare2,
  FiCamera,
  FiCheck,
  FiStar,
  FiChevronLeft,
  FiChevronRight,
  FiMessageCircle,
  FiMessageSquare,
  FiX,
  FiWifi,
  FiWind,
  FiDroplet,
  FiShield,
  FiCoffee,
  FiZap,
  FiNavigation,
  FiBox,
  FiExternalLink,
  FiShoppingBag,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import KosMap from '../../components/kos/KosMap';
import BookingModal from '../../components/booking/BookingModal';
import AnimatedModal from '../../components/common/AnimatedModal';
import ReviewForm from '../../components/review/ReviewForm';
import ReviewList from '../../components/review/ReviewList';
import { gsap, useGSAP, JK_MOTION, MM_QUERIES } from '../../lib/gsap';

const JAMBI_LANDMARKS = [
  { name: 'Universitas Jambi (UNJA Mendalo)', lat: -1.614, lng: 103.52, icon: FiBookOpen },
  { name: 'UIN STS Jambi (Sungai Duren)', lat: -1.6065, lng: 103.5095, icon: FiBookOpen },
  { name: 'Universitas Batanghari (UNBARI)', lat: -1.6045, lng: 103.593, icon: FiBookOpen },
  { name: 'WTC Batanghari (Pusat Kota)', lat: -1.592, lng: 103.618, icon: FiShoppingBag },
];

const TYPE_STYLES = {
  putra: 'bg-[var(--jk-sage-600)] text-white',
  putri: 'bg-[var(--jk-wood-500)] text-white',
  campur: 'bg-[var(--jk-ink)] text-white',
};

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

function formatDistanceLabel(km) {
  if (km < 0.1) return '< 100 m';
  return `${km} km`;
}

function getFacilityIcon(name = '') {
  const lower = name.toLowerCase();
  if (/wifi|internet|jaringan/.test(lower)) return FiWifi;
  if (/ac|kipas|pendingin|udara/.test(lower)) return FiWind;
  if (/mandi|air|shower|toilet|wc|wastafel/.test(lower)) return FiDroplet;
  if (/cctv|aman|keamanan|satpam|gerbang|kunci|akses/.test(lower)) return FiShield;
  if (/dapur|kulkas|dispenser|kompor|makan/.test(lower)) return FiCoffee;
  if (/listrik|token|lampu/.test(lower)) return FiZap;
  if (/parkir|motor|mobil|garasi/.test(lower)) return FiNavigation;
  if (/kasur|lemari|meja|kursi|laundry|jemur/.test(lower)) return FiBox;
  return FiCheck;
}

function SafeDetailPhoto({
  src,
  alt,
  width,
  height,
  priority = false,
  className = '',
  imgRef = null,
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] px-4 text-center text-[var(--jk-muted)]">
        <FiCamera className="mb-1.5 h-6 w-6 text-[var(--jk-sage-600)]" aria-hidden="true" />
        <span className="text-xs font-semibold">Foto belum tersedia</span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      width={width}
      height={height}
      fetchPriority={priority ? 'high' : undefined}
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}

function OwnerAvatar({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] text-sm font-bold text-[var(--jk-ink)]"
      >
        {(name || 'P')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Pemilik kos'}
      width={44}
      height={44}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-11 w-11 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover"
    />
  );
}

export default function KosDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [kos, setKos] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePhotoModal, setActivePhotoModal] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [bookingModalRoom, setBookingModalRoom] = useState(null);
  const [copied, setCopied] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState('');
  const [reviewBookings, setReviewBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [ratingSummary, setRatingSummary] = useState({ avg_rating: 0, total_reviews: 0 });

  const galleryRef = useRef(null);
  const heroImgRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadKosDetail() {
      setLoading(true);
      setError('');
      setSelectedRoomId(null);
      try {
        const res = await api.get(`/kos/${id}`);
        if (active) {
          setKos(res.data?.kos || null);
          setReviews(res.data?.kos?.reviews || []);
          setRatingSummary({
            avg_rating: res.data?.kos?.avg_rating || 0,
            total_reviews: res.data?.kos?.total_reviews || 0,
          });
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Kos tidak ditemukan.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadKosDetail();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (user?.role !== 'pencari') return;
    api
      .get('/bookings', { params: { status: 'active', limit: 100 } })
      .then((res) =>
        setReviewBookings(
          (res.data?.bookings || []).filter((booking) => String(booking.kos?.id) === String(id))
        )
      )
      .catch(() => setReviewBookings([]));
  }, [id, user]);

  useEffect(() => {
    api
      .get(`/reviews/kos/${id}`, { params: { limit: 50 } })
      .then((res) => {
        setReviews(res.data?.reviews || []);
        setRatingSummary(res.data?.rating_summary || { avg_rating: 0, total_reviews: 0 });
      })
      .catch(() => {});
  }, [id]);

  // Suppress Chatbot FAB whenever lightbox or booking modal is open (mobile route suppression is handled via CSS in ChatbotWidget)
  useEffect(() => {
    const shouldHide = activePhotoModal || Boolean(bookingModalRoom);
    window.dispatchEvent(
      new CustomEvent('jejakos-fab-visibility', { detail: { hidden: shouldHide } })
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent('jejakos-fab-visibility', { detail: { hidden: false } })
      );
    };
  }, [activePhotoModal, bookingModalRoom]);

  // Subtle desktop-only GSAP parallax on primary gallery image
  useGSAP(
    () => {
      if (loading || !kos || !galleryRef.current || !heroImgRef.current) return;

      const mm = gsap.matchMedia();
      mm.add(MM_QUERIES, (context) => {
        const { isDesktop, reduceMotion } = context.conditions;
        if (!isDesktop || reduceMotion) return;

        gsap.fromTo(
          heroImgRef.current,
          { yPercent: -5 },
          {
            yPercent: 5,
            ease: 'none',
            scrollTrigger: {
              trigger: galleryRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          }
        );
      });

      return () => mm.revert();
    },
    { scope: galleryRef, dependencies: [loading, kos?.id] }
  );

  // Lightbox keyboard arrow navigation
  const photos = kos?.photos || [];
  useEffect(() => {
    if (!activePhotoModal || photos.length <= 1) return;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActivePhotoIndex((i) => (i + 1) % photos.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActivePhotoIndex((i) => (i - 1 + photos.length) % photos.length);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activePhotoModal, photos.length]);

  const openLightboxAt = (index = 0) => {
    setActivePhotoIndex(index);
    setActivePhotoModal(true);
  };

  const handleChatOwner = async () => {
    setChatError('');
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.id === kos?.owner_id) {
      setChatError('Ini adalah properti kos milik Anda sendiri.');
      return;
    }

    setStartingChat(true);
    try {
      const res = await api.post('/conversations', {
        kos_id: kos.id,
        recipient_id: kos.owner_id,
      });
      const convId = res.data?.conversation?.id;
      if (convId) {
        navigate(`/conversations?id=${convId}`);
      }
    } catch (err) {
      setChatError(err.response?.data?.error || 'Gagal memulai percakapan dengan pemilik.');
    } finally {
      setStartingChat(false);
    }
  };

  const handleReviewCreated = (result) => {
    setReviews((current) => [result.review, ...current]);
    setRatingSummary(result.rating_summary);
    setKos((current) => ({ ...current, ...result.rating_summary }));
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Memuat detail kos"
        className="flex-1 bg-[var(--jk-cream-50)] py-8"
      >
        <span className="sr-only">Memuat detail kos...</span>
        <div className="mx-auto max-w-[1200px] space-y-6 px-4 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-5 w-48 animate-pulse rounded bg-[var(--jk-cream-200)]" />
          <div className="h-10 w-2/3 animate-pulse rounded bg-[var(--jk-cream-200)]" />
          <div className="h-[240px] animate-pulse rounded-[18px] bg-[var(--jk-cream-200)] sm:h-[420px]" />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-[14px] bg-[var(--jk-cream-200)] lg:col-span-8" />
            <div className="h-64 animate-pulse rounded-[18px] bg-[var(--jk-sage-100)] lg:col-span-4" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !kos) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--jk-cream-50)] px-4 py-20">
        <div className="w-full max-w-md space-y-4 rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-8 text-center">
          <FiHome className="mx-auto h-10 w-10 text-[var(--jk-sage-600)]" aria-hidden="true" />
          <h1 className="jk-display text-2xl font-semibold text-[var(--jk-ink)]">
            Kos Tidak Ditemukan
          </h1>
          <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
            {error || 'Properti kos yang Anda cari mungkin telah dinonaktifkan atau belum disetujui.'}
          </p>
          <Link to="/kos" className="jk-btn-primary text-sm">
            Kembali ke Pencarian Kos
          </Link>
        </div>
      </div>
    );
  }

  const rooms = kos.rooms || [];
  const availableRooms = rooms.filter((r) => r.is_available);
  const availableRoomsCount = rooms.length > 0 ? availableRooms.length : kos.available_rooms || 0;
  const minRoomPrice = rooms.length
    ? Math.min(...rooms.map((r) => Number(r.price)))
    : Number(kos.min_price || 0);

  const activeRoom =
    (selectedRoomId && availableRooms.find((r) => String(r.id) === String(selectedRoomId))) ||
    availableRooms[0] ||
    rooms[0] ||
    null;

  const displayPrice = activeRoom?.price ? Number(activeRoom.price) : minRoomPrice;
  const displayPeriod = activeRoom?.pay_period || 'bulan';
  const displayRoomLabel = activeRoom?.room_number || (activeRoom?.id ? `Kamar #${activeRoom.id}` : '');

  const primaryPhoto = getPhotoUrl(kos.primary_photo || photos[0]?.photo_url);
  const secondaryPhotos = photos.slice(1, 5);
  const currentModalPhoto = photos[activePhotoIndex] || photos[0];

  const isListingBookable =
    Boolean(kos.is_approved) && kos.status === 'active' && !kos.owner_is_deleted;
  const bookingBlockReason = kos.owner_is_deleted
    ? 'Akun pemilik kos ini telah dinonaktifkan sehingga pemesanan tidak dapat diajukan.'
    : !kos.is_approved || kos.status !== 'active'
      ? 'Listing kos ini sedang tidak aktif atau belum terverifikasi sehingga pemesanan tidak dapat diajukan.'
      : '';

  const openBookingForActiveRoom = () => {
    if (!isListingBookable) return;
    setBookingModalRoom(
      activeRoom && activeRoom.is_available
        ? activeRoom
        : availableRooms[0] || rooms[0] || { price: minRoomPrice, room_number: 'Kamar Pilihan' }
    );
  };

  const googleMapsUrl =
    kos.latitude && kos.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${kos.latitude},${kos.longitude}`
      : null;

  const mapKosItem = {
    ...kos,
    min_price: minRoomPrice || displayPrice,
  };

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] pb-32 pt-4 sm:pt-6 lg:pb-16">
      <div className="mx-auto max-w-[1200px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Single-row Breadcrumb & Share action (never wraps awkwardly on 390px) */}
        <div className="flex flex-nowrap items-center justify-between gap-3 text-xs text-[var(--jk-muted)]">
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
            <Link to="/" className="shrink-0 hover:text-[var(--jk-ink)] hover:underline">
              Beranda
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/kos" className="shrink-0 hover:text-[var(--jk-ink)] hover:underline">
              Cari Kos
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate font-bold text-[var(--jk-ink)]">{kos.name}</span>
          </nav>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
          >
            <FiShare2 className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
            <span>{copied ? 'Disalin' : 'Bagikan'}</span>
          </button>
        </div>

        {/* Editorial Property Header ABOVE the Photo Gallery */}
        <header className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-[7px] px-2.5 py-1 text-xs font-bold capitalize ${
                TYPE_STYLES[kos.type] || 'bg-[var(--jk-ink)] text-white'
              }`}
            >
              Kos {kos.type || 'Umum'}
            </span>

            {kos.is_approved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-3 py-1 text-xs font-bold text-[var(--jk-success-text)]">
                <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Terverifikasi JeJakos</span>
              </span>
            )}

            {Number(ratingSummary.avg_rating || kos.avg_rating) > 0 && (
              <div className="jk-tabular inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-3 py-1 text-xs font-bold text-[var(--jk-warn-text)]">
                <FiStar className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>{ratingSummary.avg_rating || kos.avg_rating}</span>
                <span className="font-medium">
                  ({ratingSummary.total_reviews || kos.total_reviews || 0} ulasan)
                </span>
              </div>
            )}
          </div>

          <h1 className="jk-display text-[clamp(1.75rem,3vw+0.8rem,2.75rem)] font-semibold leading-[1.1] text-[var(--jk-ink)]">
            {kos.name}
          </h1>

          <p className="flex items-start gap-2 text-sm text-[var(--jk-ink-body)]">
            <FiMapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-wood-500)]"
              aria-hidden="true"
            />
            <span>
              {kos.district ? `${kos.district}, ` : ''}
              {kos.address}
            </span>
          </p>
        </header>

        {/* Adaptive Architectural Photo Gallery (0, 1, 2, 3, 4, or 5+ photos with zero blank boxes) */}
        <section ref={galleryRef} aria-label="Galeri foto properti">
          <div className="relative overflow-hidden rounded-[18px] border border-[var(--jk-wood-400)]/55 bg-[var(--jk-sage-100)]">
            {photos.length === 0 ? (
              <div className="flex h-[240px] flex-col items-center justify-center text-sm text-[var(--jk-muted)] sm:h-[380px]">
                <FiCamera className="mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
                <span>Belum ada foto yang diunggah untuk kos ini</span>
              </div>
            ) : photos.length === 1 ? (
              <button
                type="button"
                onClick={() => openLightboxAt(0)}
                aria-label={`Perbesar foto ${kos.name}`}
                className="group block h-[240px] w-full overflow-hidden text-left sm:h-[420px]"
              >
                <SafeDetailPhoto
                  imgRef={heroImgRef}
                  src={primaryPhoto}
                  alt={kos.name}
                  width={1200}
                  height={560}
                  priority
                  className="h-[112%] w-full -translate-y-[6%] object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </button>
            ) : photos.length === 2 ? (
              <div className="grid h-[240px] grid-cols-1 gap-2 sm:h-[380px] md:h-[420px] md:grid-cols-[1.45fr_1fr]">
                <button
                  type="button"
                  onClick={() => openLightboxAt(0)}
                  aria-label={`Buka foto utama ${kos.name}`}
                  className="group relative h-full overflow-hidden text-left"
                >
                  <SafeDetailPhoto
                    imgRef={heroImgRef}
                    src={primaryPhoto}
                    alt={kos.name}
                    width={960}
                    height={600}
                    priority
                    className="h-[112%] w-full -translate-y-[6%] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => openLightboxAt(1)}
                  aria-label={`Buka foto 2 dari ${kos.name}`}
                  className="group hidden h-full overflow-hidden text-left md:block"
                >
                  <SafeDetailPhoto
                    src={getPhotoUrl(secondaryPhotos[0]?.photo_url)}
                    alt={`${kos.name} foto 2`}
                    width={640}
                    height={600}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </button>
              </div>
            ) : photos.length === 3 ? (
              <div className="grid h-[240px] grid-cols-1 gap-2 sm:h-[380px] md:h-[420px] md:grid-cols-[1.45fr_1fr]">
                <button
                  type="button"
                  onClick={() => openLightboxAt(0)}
                  aria-label={`Buka foto utama ${kos.name}`}
                  className="group relative h-full overflow-hidden text-left"
                >
                  <SafeDetailPhoto
                    imgRef={heroImgRef}
                    src={primaryPhoto}
                    alt={kos.name}
                    width={960}
                    height={600}
                    priority
                    className="h-[112%] w-full -translate-y-[6%] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="hidden h-full grid-rows-2 gap-2 md:grid">
                  {secondaryPhotos.slice(0, 2).map((p, idx) => (
                    <button
                      key={p.id || idx}
                      type="button"
                      onClick={() => openLightboxAt(idx + 1)}
                      aria-label={`Buka foto ${idx + 2} dari ${kos.name}`}
                      className="group h-full overflow-hidden text-left"
                    >
                      <SafeDetailPhoto
                        src={getPhotoUrl(p.photo_url)}
                        alt={`${kos.name} foto ${idx + 2}`}
                        width={560}
                        height={300}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : photos.length === 4 ? (
              <div className="grid h-[240px] grid-cols-1 gap-2 sm:h-[380px] md:h-[420px] md:grid-cols-[1.35fr_1fr]">
                <button
                  type="button"
                  onClick={() => openLightboxAt(0)}
                  aria-label={`Buka foto utama ${kos.name}`}
                  className="group relative h-full overflow-hidden text-left"
                >
                  <SafeDetailPhoto
                    imgRef={heroImgRef}
                    src={primaryPhoto}
                    alt={kos.name}
                    width={960}
                    height={600}
                    priority
                    className="h-[112%] w-full -translate-y-[6%] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="hidden h-full grid-rows-2 gap-2 md:grid">
                  <button
                    type="button"
                    onClick={() => openLightboxAt(1)}
                    aria-label={`Buka foto 2 dari ${kos.name}`}
                    className="group h-full overflow-hidden text-left"
                  >
                    <SafeDetailPhoto
                      src={getPhotoUrl(secondaryPhotos[0]?.photo_url)}
                      alt={`${kos.name} foto 2`}
                      width={560}
                      height={280}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </button>
                  <div className="grid h-full grid-cols-2 gap-2">
                    {secondaryPhotos.slice(1, 3).map((p, idx) => (
                      <button
                        key={p.id || idx}
                        type="button"
                        onClick={() => openLightboxAt(idx + 2)}
                        aria-label={`Buka foto ${idx + 3} dari ${kos.name}`}
                        className="group h-full overflow-hidden text-left"
                      >
                        <SafeDetailPhoto
                          src={getPhotoUrl(p.photo_url)}
                          alt={`${kos.name} foto ${idx + 3}`}
                          width={320}
                          height={280}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid h-[240px] grid-cols-1 gap-2 sm:h-[380px] md:h-[420px] md:grid-cols-4">
                <button
                  type="button"
                  onClick={() => openLightboxAt(0)}
                  aria-label={`Buka foto utama ${kos.name}`}
                  className="group relative h-full overflow-hidden text-left md:col-span-2"
                >
                  <SafeDetailPhoto
                    imgRef={heroImgRef}
                    src={primaryPhoto}
                    alt={kos.name}
                    width={960}
                    height={600}
                    priority
                    className="h-[112%] w-full -translate-y-[6%] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="hidden h-full grid-cols-2 grid-rows-2 gap-2 md:col-span-2 md:grid">
                  {secondaryPhotos.slice(0, 4).map((p, idx) => (
                    <button
                      key={p.id || idx}
                      type="button"
                      onClick={() => openLightboxAt(idx + 1)}
                      aria-label={`Buka foto ${idx + 2} dari ${kos.name}`}
                      className="group h-full overflow-hidden text-left"
                    >
                      <SafeDetailPhoto
                        src={getPhotoUrl(p.photo_url)}
                        alt={`${kos.name} foto ${idx + 2}`}
                        width={480}
                        height={300}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {photos.length > 1 && (
              <button
                type="button"
                onClick={() => openLightboxAt(0)}
                className="jk-tabular absolute bottom-3.5 right-3.5 inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[var(--jk-cream-50)]/30 bg-[var(--jk-sage-900)]/90 px-3.5 py-2 text-xs font-bold text-[var(--jk-cream-50)] backdrop-blur-xs hover:bg-[var(--jk-sage-900)]"
              >
                <FiCamera className="h-4 w-4" aria-hidden="true" />
                <span>Lihat Semua ({photos.length} Foto)</span>
              </button>
            )}
          </div>
        </section>

        {/* Main 2-column content: clean hairline editorial flow left + sticky sage booking card right */}
        <div className="grid grid-cols-1 items-start gap-8 pt-1 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial Column (8 cols) */}
          <div className="space-y-8 lg:col-span-8">
            {/* Compact Architectural Spec Strip (no clipping on 390px) */}
            <dl className="grid grid-cols-3 gap-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jk-muted)]">
                  Tipe
                </dt>
                <dd className="mt-1 text-sm font-bold capitalize text-[var(--jk-ink)]">
                  Kos {kos.type || 'Umum'}
                </dd>
              </div>
              <div className="border-l border-[var(--jk-cream-300)] pl-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jk-muted)]">
                  Ketersediaan
                </dt>
                <dd className="jk-tabular mt-1 text-sm font-bold text-[var(--jk-sage-700)]">
                  {availableRoomsCount} / {rooms.length || availableRoomsCount} Unit
                </dd>
              </div>
              <div className="border-l border-[var(--jk-cream-300)] pl-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jk-muted)]">
                  Kecamatan
                </dt>
                <dd className="mt-1 text-sm font-bold leading-snug text-[var(--jk-ink)]">
                  {kos.district || 'Kota Jambi'}
                </dd>
              </div>
            </dl>

            {/* Description */}
            <section className="space-y-3 border-t border-[var(--jk-cream-300)] pt-7">
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                Deskripsi Properti
              </h2>
              <p className="max-w-[68ch] whitespace-pre-line text-sm leading-relaxed text-[var(--jk-ink-body)]">
                {kos.description ||
                  'Kos bersih, aman, dan nyaman di lingkungan strategis Provinsi Jambi. Dekat fasilitas umum, tempat makan, dan akses jalan utama.'}
              </p>
            </section>

            {/* Facilities with semantic icons */}
            <section className="space-y-4 border-t border-[var(--jk-cream-300)] pt-7">
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                Fasilitas Kos
              </h2>
              {kos.facilities && kos.facilities.length > 0 ? (
                <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  {kos.facilities.map((f) => {
                    const FacilityIcon = getFacilityIcon(f.name);
                    return (
                      <li
                        key={f.id || f.name}
                        className="flex items-center gap-2.5 text-sm font-medium text-[var(--jk-ink)]"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]"
                        >
                          <FacilityIcon className="h-4 w-4" />
                        </span>
                        <span className="leading-snug">{f.name}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-[var(--jk-muted)]">
                  Belum ada daftar fasilitas terperinci untuk kos ini.
                </p>
              )}
            </section>

            {/* Interactive Room Selector synced to Sticky Booking Card */}
            <section id="daftar-kamar" className="space-y-4 border-t border-[var(--jk-cream-300)] pt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                    Daftar Kamar &amp; Pilihan Sewa
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                    Pilih unit kamar yang tersedia untuk melihat harga dan langsung melanjutkan pemesanan.
                  </p>
                </div>
                <span className="jk-tabular text-xs font-bold text-[var(--jk-sage-700)]">
                  {availableRoomsCount} tersedia dari {rooms.length} unit
                </span>
              </div>

              {rooms.length === 0 ? (
                <p className="text-sm text-[var(--jk-muted)]">
                  Belum ada data kamar yang ditambahkan pemilik.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {rooms.map((room) => {
                    const isSelected = activeRoom && String(activeRoom.id) === String(room.id);
                    const isAvail = Boolean(room.is_available);

                    return (
                      <div
                        key={room.id}
                        className={`relative overflow-hidden rounded-[14px] border transition-colors ${
                          !isAvail
                            ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]/70 opacity-80'
                            : isSelected
                              ? 'border-[var(--jk-wood-500)] bg-[var(--jk-sage-50)] shadow-xs'
                              : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] hover:border-[var(--jk-sage-border)]'
                        }`}
                      >
                        {isSelected && isAvail && (
                          <motion.span
                            layoutId="detail-selected-room-bar"
                            transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                            className="absolute inset-y-0 left-0 w-1 bg-[var(--jk-wood-500)]"
                            aria-hidden="true"
                          />
                        )}

                        <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-[var(--jk-ink)]">
                                {room.room_number || `Kamar #${room.id}`}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  isAvail
                                    ? 'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                                    : 'bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
                                }`}
                              >
                                {isAvail ? (
                                  <>
                                    <FiCheck className="h-3 w-3" aria-hidden="true" />
                                    <span>Tersedia</span>
                                  </>
                                ) : (
                                  <>
                                    <FiX className="h-3 w-3" aria-hidden="true" />
                                    <span>Terisi</span>
                                  </>
                                )}
                              </span>
                              {isSelected && isAvail && (
                                <span className="rounded-full bg-[var(--jk-wood-500)] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                  Unit Dipilih
                                </span>
                              )}
                            </div>

                            <p className="jk-tabular text-base font-extrabold text-[var(--jk-wood-500)]">
                              {formatCurrency(room.price)}
                              <span className="ml-1 text-xs font-medium text-[var(--jk-muted)]">
                                /{room.pay_period}
                              </span>
                            </p>

                            {room.description && (
                              <p className="text-xs leading-relaxed text-[var(--jk-muted)]">
                                {room.description}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {isAvail ? (
                              <>
                                {!isSelected && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedRoomId(room.id)}
                                    className="jk-btn-outline min-h-10 px-3.5 py-2 text-xs"
                                  >
                                    Pilih Unit
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={!isListingBookable}
                                  onClick={() => {
                                    if (!isListingBookable) return;
                                    setSelectedRoomId(room.id);
                                    setBookingModalRoom(room);
                                  }}
                                  className={`min-h-10 rounded-[10px] border px-3.5 py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                    isSelected
                                      ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-700)] text-white hover:bg-[var(--jk-sage-900)]'
                                      : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]'
                                  }`}
                                >
                                  {isListingBookable ? 'Pesan Unit Ini' : 'Tidak Dapat Dipesan'}
                                </button>
                              </>
                            ) : (
                              <span className="text-xs font-semibold text-[var(--jk-muted)]">
                                Tidak tersedia
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Location & Landmark Distances */}
            <section className="space-y-4 border-t border-[var(--jk-cream-300)] pt-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                  Lokasi &amp; Jarak ke Kampus
                </h2>
                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                  >
                    <span>Buka di Google Maps</span>
                    <FiExternalLink className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {JAMBI_LANDMARKS.map((lm) => {
                  const dist = calculateDistanceKm(kos.latitude, kos.longitude, lm.lat, lm.lng);
                  const LandmarkIcon = lm.icon;
                  return (
                    <div
                      key={lm.name}
                      className="space-y-1.5 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5"
                    >
                      <LandmarkIcon
                        className="h-4 w-4 text-[var(--jk-wood-500)]"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-1 block text-xs font-bold text-[var(--jk-ink)]">
                        {lm.name.split(' (')[0]}
                      </span>
                      <span className="jk-tabular block text-sm font-extrabold text-[var(--jk-sage-700)]">
                        {formatDistanceLabel(dist)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <KosMap
                kosList={[mapKosItem]}
                center={[kos.latitude, kos.longitude]}
                zoom={15}
                showLegend={false}
                className="h-[360px]"
              />
            </section>

            {/* Reviews */}
            <section className="space-y-6 border-t border-[var(--jk-cream-300)] pt-7">
              <ReviewList reviews={reviews} summary={ratingSummary} />
              {user?.role === 'pencari' && (
                <ReviewForm bookings={reviewBookings} onCreated={handleReviewCreated} />
              )}
            </section>
          </div>

          {/* Right Sticky Booking Card (Sage-100, synced to selected room) */}
          <aside className="lg:sticky lg:top-24 lg:col-span-4">
            <div className="space-y-5 rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-5 shadow-[var(--jk-shadow-lift)] sm:p-6">
              <div className="space-y-1">
                <span className="block text-xs font-semibold text-[var(--jk-sage-700)]">
                  {activeRoom?.is_available && displayRoomLabel
                    ? `Unit dipilih: ${displayRoomLabel}`
                    : 'Harga sewa mulai'}
                </span>
                <div className="jk-tabular flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-[var(--jk-wood-500)] sm:text-3xl">
                    {formatCurrency(displayPrice)}
                  </span>
                  <span className="text-xs font-semibold text-[var(--jk-muted)]">
                    /{displayPeriod}
                  </span>
                </div>
                <p className="jk-tabular text-xs font-medium text-[var(--jk-ink-body)]">
                  {availableRoomsCount > 0
                    ? `${availableRoomsCount} kamar siap huni saat ini`
                    : 'Semua kamar sedang terisi'}
                </p>
              </div>

              {chatError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-medium text-[var(--jk-danger-text)]"
                >
                  {chatError}
                </div>
              )}

              {bookingBlockReason && (
                <div
                  role="status"
                  className="rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-medium text-[var(--jk-danger-text)]"
                >
                  {bookingBlockReason}
                </div>
              )}

              <div className="space-y-2.5 border-t border-[var(--jk-sage-200)] pt-4">
                <button
                  type="button"
                  onClick={openBookingForActiveRoom}
                  disabled={!isListingBookable || availableRoomsCount === 0}
                  className="jk-btn-primary w-full text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {!isListingBookable
                    ? 'Pemesanan Tidak Tersedia'
                    : availableRoomsCount > 0
                      ? displayRoomLabel
                        ? `Pesan ${displayRoomLabel}`
                        : 'Pesan Kamar Sekarang'
                      : 'Kamar Saat Ini Penuh'}
                </button>

                <button
                  type="button"
                  onClick={handleChatOwner}
                  disabled={startingChat}
                  className="jk-btn-outline w-full bg-[var(--jk-cream-50)] text-xs sm:text-sm"
                >
                  <FiMessageCircle className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
                  <span>{startingChat ? 'Menghubungkan...' : 'Chat Pemilik di JeJakos'}</span>
                </button>

                {kos.owner_phone && (
                  <a
                    href={`https://wa.me/${kos.owner_phone
                      .replace(/^0/, '62')
                      .replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                      `Halo ${kos.owner_name || 'Pemilik Kos'}, saya tertarik dengan ${kos.name} di JeJakos.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-[10px] px-3 text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
                  >
                    <FiMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Atau hubungi via WhatsApp</span>
                  </a>
                )}
              </div>

              {/* Owner profile snippet */}
              <div className="flex items-center gap-3 border-t border-[var(--jk-sage-200)] pt-4">
                <OwnerAvatar src={getPhotoUrl(kos.owner_photo)} name={kos.owner_name} />
                <div className="min-w-0 text-xs leading-snug">
                  <p className="truncate font-bold text-[var(--jk-ink)]">
                    {kos.owner_name || 'Pemilik Kos Terverifikasi'}
                  </p>
                  <p className="mt-0.5 text-[var(--jk-muted)]">Pemilik properti di Jambi</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar with Price + Safe-Area Padding (Chatbot FAB hidden on < lg) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)]/96 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[var(--jk-shadow-overlay)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="jk-tabular truncate text-base font-extrabold leading-tight text-[var(--jk-wood-500)]">
              {formatCurrency(displayPrice)}
              <span className="ml-0.5 text-[11px] font-medium text-[var(--jk-muted)]">
                /{displayPeriod === 'bulanan' ? 'bln' : displayPeriod}
              </span>
            </p>
            <p className="truncate text-[11px] font-semibold text-[var(--jk-muted)]">
              {displayRoomLabel || `${availableRoomsCount} kamar tersedia`}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleChatOwner}
              disabled={startingChat}
              aria-label="Chat pemilik kos"
              className="jk-btn-outline min-h-11 px-3 text-xs"
            >
              <FiMessageCircle className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={openBookingForActiveRoom}
              disabled={!isListingBookable || availableRoomsCount === 0}
              className="jk-btn-primary min-h-11 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {!isListingBookable
                ? 'Nonaktif'
                : availableRoomsCount > 0
                  ? 'Pesan Kamar'
                  : 'Penuh'}
            </button>
          </div>
        </div>
      </div>

      {/* Accessible Photo Gallery Lightbox Modal */}
      <AnimatedModal
        isOpen={activePhotoModal}
        onClose={() => setActivePhotoModal(false)}
        title={`Galeri Foto: ${kos.name}`}
        subtitle={`${activePhotoIndex + 1} dari ${photos.length} foto`}
        maxWidthClass="max-w-4xl"
      >
        {currentModalPhoto && (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-sage-900)]">
              <div className="aspect-[16/10] w-full">
                <SafeDetailPhoto
                  src={getPhotoUrl(currentModalPhoto.photo_url)}
                  alt={`${kos.name} foto ${activePhotoIndex + 1}`}
                  className="h-full w-full object-contain"
                />
              </div>

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIndex((i) => (i - 1 + photos.length) % photos.length)
                    }
                    aria-label="Foto sebelumnya"
                    className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--jk-cream-50)]/30 bg-[var(--jk-sage-900)]/85 text-white hover:bg-[var(--jk-wood-500)]"
                  >
                    <FiChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePhotoIndex((i) => (i + 1) % photos.length)}
                    aria-label="Foto berikutnya"
                    className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--jk-cream-50)]/30 bg-[var(--jk-sage-900)]/85 text-white hover:bg-[var(--jk-wood-500)]"
                  >
                    <FiChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {photos.map((p, idx) => (
                  <button
                    key={p.id || idx}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`Pilih foto ${idx + 1}`}
                    aria-current={idx === activePhotoIndex ? 'true' : undefined}
                    className={`aspect-[16/10] overflow-hidden rounded-[8px] border-2 ${
                      idx === activePhotoIndex
                        ? 'border-[var(--jk-wood-500)]'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeDetailPhoto
                      src={getPhotoUrl(p.photo_url)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </AnimatedModal>

      {/* Booking Form Modal */}
      <BookingModal
        isOpen={Boolean(bookingModalRoom)}
        onClose={() => setBookingModalRoom(null)}
        kos={kos}
        initialRoom={bookingModalRoom}
        onBookingSuccess={() => {
          api
            .get(`/kos/${id}`)
            .then((res) => {
              if (res.data?.kos) setKos(res.data.kos);
            })
            .catch(() => {});
        }}
      />
    </div>
  );
}
