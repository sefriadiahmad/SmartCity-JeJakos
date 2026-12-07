import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FiAlertTriangle,
  FiHome,
  FiCamera,
  FiMapPin,
  FiLayers,
  FiEdit2,
  FiTrash2,
  FiPlus,
  FiClock,
  FiCheckCircle,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import AnimatedModal from '../../components/common/AnimatedModal';
import KosFormModal from './components/KosFormModal';
import RoomManagementModal from './components/RoomManagementModal';
import PhotoUploadModal from './components/PhotoUploadModal';
import PesananMasukTab from './components/PesananMasukTab';
import TagihanPenghuniTab from './components/TagihanPenghuniTab';

const SECTION_HEADER = {
  kos: {
    eyebrow: 'Operasional pemilik',
    title: 'Kelola Properti & Sewa Kos',
    description:
      'Atur daftar kos, ketersediaan kamar, foto properti, dan tarif sewa Anda di Jambi.',
  },
  bookings: {
    eyebrow: 'Operasional pemilik',
    title: 'Pesanan Masuk',
    description:
      'Tinjau, terima, atau kelola permohonan sewa kamar dari calon penghuni kos Anda.',
  },
  invoices: {
    eyebrow: 'Operasional pemilik',
    title: 'Tagihan Penghuni',
    description:
      'Pantau status pembayaran sewa bulanan dan catat pelunasan tunai maupun transfer.',
  },
};

const TYPE_BADGE_STYLES = {
  putra: 'bg-[var(--jk-sage-600)] text-white',
  putri: 'bg-[var(--jk-wood-500)] text-white',
  campur: 'bg-[var(--jk-ink)] text-white',
};

function OwnerKosPhoto({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] text-xs font-semibold text-[var(--jk-muted)]">
        <FiCamera className="mb-1.5 h-6 w-6 text-[var(--jk-sage-600)]" aria-hidden="true" />
        <span>Belum ada foto</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={640}
      height={360}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className="h-full w-full object-cover"
    />
  );
}

export default function PemilikDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = rawTab === 'bookings' ? 'bookings' : rawTab === 'invoices' ? 'invoices' : 'kos';
  const sectionMeta = SECTION_HEADER[activeTab];

  const [kosList, setKosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [kosModalOpen, setKosModalOpen] = useState(false);
  const [selectedKosForEdit, setSelectedKosForEdit] = useState(null);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [selectedKosForRooms, setSelectedKosForRooms] = useState(null);

  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [selectedKosForPhotos, setSelectedKosForPhotos] = useState(null);

  // Delete Confirmation Modal
  const [kosToDelete, setKosToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const userId = user?.id;

  const fetchMyKos = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/kos?owner_id=${userId}&limit=100`);
      setKosList(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat data kos Anda');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!userId) return;
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/kos?owner_id=${userId}&limit=100`);
        if (active) setKosList(res.data?.data || []);
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat data kos Anda');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [userId]);

  // Register global callbacks for post-creation flow in KosFormModal
  useEffect(() => {
    window.__jejakos_openRooms = (kos) => {
      setSelectedKosForRooms(kos);
      setRoomModalOpen(true);
    };
    window.__jejakos_openPhotos = (kos) => {
      setSelectedKosForPhotos(kos);
      setPhotoModalOpen(true);
    };
    return () => {
      delete window.__jejakos_openRooms;
      delete window.__jejakos_openPhotos;
    };
  }, []);

  const handleOpenCreateKos = () => {
    setSelectedKosForEdit(null);
    setKosModalOpen(true);
  };

  const handleOpenEditKos = (kos) => {
    setSelectedKosForEdit(kos);
    setKosModalOpen(true);
  };

  const handleDeleteKos = (kos) => {
    setKosToDelete(kos);
    setDeleteError('');
  };

  const handleConfirmDeleteKos = async () => {
    if (!kosToDelete) return;
    setDeleteLoading(true);
    setDeleteError('');
    try {
      await api.delete(`/kos/${kosToDelete.id}`);
      setKosToDelete(null);
      fetchMyKos();
    } catch (err) {
      setDeleteError(err.response?.data?.error || 'Gagal menghapus kos');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleOpenRooms = (kos) => {
    setSelectedKosForRooms(kos);
    setRoomModalOpen(true);
  };

  const handleOpenPhotos = (kos) => {
    setSelectedKosForPhotos(kos);
    setPhotoModalOpen(true);
  };

  const totalKos = kosList.length;
  const totalRooms = kosList.reduce((acc, k) => acc + (k.total_rooms || 0), 0);
  const availableRooms = kosList.reduce((acc, k) => acc + (k.available_rooms || 0), 0);
  const occupiedRooms = totalRooms - availableRooms;

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Unapproved Notice Banner */}
        {user?.role === 'pemilik' && !user?.is_approved && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[16px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-4 text-[var(--jk-warn-text)]"
          >
            <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="text-xs leading-relaxed">
              <p className="text-sm font-bold">Akun Dalam Verifikasi Admin</p>
              <p className="mt-0.5">
                Akun pemilik Anda sedang ditinjau oleh Admin JeJakos. Setelah diverifikasi, seluruh listing kos yang Anda daftarkan akan tampil untuk pencari kos.
              </p>
            </div>
          </div>
        )}

        {/* Header & Primary Action */}
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="jk-label text-[var(--jk-sage-700)]">{sectionMeta.eyebrow}</p>
            <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
              {sectionMeta.title}
            </h1>
            <p className="mt-1 text-sm text-[var(--jk-muted)]">{sectionMeta.description}</p>
          </div>

          {activeTab === 'kos' && (
            <button
              type="button"
              onClick={handleOpenCreateKos}
              className="jk-btn-primary text-xs sm:text-sm"
            >
              <FiPlus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Kos Baru</span>
            </button>
          )}
        </div>

        {/* Active Section View (switched via DashboardLayout sidebar links) */}
        {activeTab === 'bookings' ? (
          <PesananMasukTab />
        ) : activeTab === 'invoices' ? (
          <TagihanPenghuniTab kosList={kosList} />
        ) : (
          <>
            {/* Property Stats Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="jk-card p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                  Total Kos
                </p>
                <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-ink)]">
                  {totalKos}
                </p>
                <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Properti terdaftar</p>
              </div>

              <div className="jk-card p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                  Total Kamar
                </p>
                <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-ink)]">
                  {totalRooms}
                </p>
                <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Semua unit kamar</p>
              </div>

              <div className="rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                  Kamar Tersedia
                </p>
                <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-sage-700)]">
                  {availableRooms}
                </p>
                <p className="mt-0.5 text-xs text-[var(--jk-sage-700)]">Siap dihuni</p>
              </div>

              <div className="jk-card p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                  Kamar Terisi
                </p>
                <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-wood-500)]">
                  {occupiedRooms}
                </p>
                <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Sedang disewa</p>
              </div>
            </div>

            {/* Kos List Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] pb-3">
                <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                  Daftar Properti Kos Anda
                </h2>
                <span className="jk-tabular text-xs font-bold text-[var(--jk-muted)]">
                  {kosList.length} properti
                </span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-4 text-xs font-medium text-[var(--jk-danger-text)]"
                >
                  {error}
                </div>
              )}

              {loading ? (
                <div
                  role="status"
                  aria-label="Memuat daftar properti kos"
                  className="grid grid-cols-1 gap-5 md:grid-cols-2"
                >
                  <span className="sr-only">Memuat daftar properti kos...</span>
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      aria-hidden="true"
                      className="h-80 animate-pulse rounded-[16px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
                    />
                  ))}
                </div>
              ) : kosList.length === 0 ? (
                <div className="space-y-4 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center sm:p-14">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
                    <FiHome className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                      Belum Ada Properti Kos
                    </h3>
                    <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--jk-muted)]">
                      Mulai kelola properti kos Anda secara digital dengan menambahkan listing pertama.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCreateKos}
                    className="jk-btn-primary text-sm"
                  >
                    <FiPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Tambah Kos Sekarang</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {kosList.map((kos) => {
                    const photoSrc = getPhotoUrl(kos.primary_photo || kos.photos?.[0]?.photo_url);

                    return (
                      <article
                        key={kos.id}
                        className="jk-card flex flex-col justify-between overflow-hidden"
                      >
                        <div>
                          {/* Photo header */}
                          <div className="relative aspect-[16/9] overflow-hidden bg-[var(--jk-sage-100)]">
                            <OwnerKosPhoto src={photoSrc} alt={kos.name} />

                            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                              <span
                                className={`rounded-[7px] px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                                  TYPE_BADGE_STYLES[kos.type] || 'bg-[var(--jk-ink)] text-white'
                                }`}
                              >
                                Kos {kos.type}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1 rounded-[7px] px-2.5 py-0.5 text-[11px] font-bold ${
                                  kos.is_approved
                                    ? 'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                                    : 'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                                }`}
                              >
                                {kos.is_approved ? (
                                  <>
                                    <FiCheckCircle className="h-3 w-3" aria-hidden="true" />
                                    <span>Terverifikasi</span>
                                  </>
                                ) : (
                                  <>
                                    <FiClock className="h-3 w-3" aria-hidden="true" />
                                    <span>Menunggu Verifikasi</span>
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="absolute right-3 top-3">
                              <span
                                className={`rounded-[7px] px-2.5 py-0.5 text-[11px] font-bold ${
                                  kos.status === 'active'
                                    ? 'bg-[var(--jk-cream-50)]/95 text-[var(--jk-ink)]'
                                    : 'bg-[var(--jk-ink)] text-[var(--jk-cream-50)]'
                                }`}
                              >
                                {kos.status === 'active' ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                          </div>

                          {/* Card content */}
                          <div className="space-y-3 p-5">
                            <div>
                              <h3 className="jk-display line-clamp-1 text-lg font-semibold text-[var(--jk-ink)]">
                                {kos.name}
                              </h3>
                              <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--jk-muted)]">
                                <FiMapPin
                                  className="h-3.5 w-3.5 shrink-0 text-[var(--jk-wood-500)]"
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {kos.district ? `${kos.district}, ` : ''}
                                  {kos.address}
                                </span>
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3.5 py-2.5 text-xs">
                              <div className="jk-tabular">
                                <span className="text-[var(--jk-muted)]">Unit: </span>
                                <strong className="font-bold text-[var(--jk-ink)]">
                                  {kos.total_rooms || 0} Kamar
                                </strong>
                                <span className="ml-1.5 font-bold text-[var(--jk-sage-700)]">
                                  ({kos.available_rooms || 0} tersedia)
                                </span>
                              </div>
                              <div className="jk-tabular">
                                <span className="text-[var(--jk-muted)]">Mulai: </span>
                                <strong className="font-extrabold text-[var(--jk-wood-500)]">
                                  {kos.min_price > 0 ? formatCurrency(kos.min_price) : '-'}
                                </strong>
                              </div>
                            </div>

                            {kos.facilities && kos.facilities.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {kos.facilities.slice(0, 4).map((f) => (
                                  <span
                                    key={f.id || f.name}
                                    className="rounded-[7px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--jk-ink-body)]"
                                  >
                                    {f.name}
                                  </span>
                                ))}
                                {kos.facilities.length > 4 && (
                                  <span className="jk-tabular rounded-[7px] bg-[var(--jk-cream-200)] px-2 py-0.5 text-[11px] font-semibold text-[var(--jk-muted)]">
                                    +{kos.facilities.length - 4}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Actions Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]/65 px-5 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenRooms(kos)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:bg-[var(--jk-sage-200)]"
                            >
                              <FiLayers className="h-3.5 w-3.5 text-[var(--jk-sage-700)]" aria-hidden="true" />
                              <span className="jk-tabular">Kamar ({kos.total_rooms || 0})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPhotos(kos)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)] transition-colors hover:bg-[var(--jk-sage-50)]"
                            >
                              <FiCamera className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
                              <span className="jk-tabular">Galeri ({kos.photos?.length || 0})</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditKos(kos)}
                              className="inline-flex min-h-10 items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-xs font-bold text-[var(--jk-ink-body)] hover:bg-[var(--jk-cream-200)] hover:text-[var(--jk-ink)]"
                            >
                              <FiEdit2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKos(kos)}
                              className="inline-flex min-h-10 items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-xs font-bold text-[var(--jk-danger-text)] hover:bg-[var(--jk-danger-bg)]"
                            >
                              <FiTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      {kosModalOpen && (
        <KosFormModal
          key={selectedKosForEdit?.id || 'new'}
          isOpen={kosModalOpen}
          onClose={() => setKosModalOpen(false)}
          onSuccess={() => fetchMyKos()}
          initialData={selectedKosForEdit}
        />
      )}

      {roomModalOpen && (
        <RoomManagementModal
          key={selectedKosForRooms?.id}
          isOpen={roomModalOpen}
          onClose={() => setRoomModalOpen(false)}
          kos={selectedKosForRooms}
          onRoomsUpdated={() => fetchMyKos()}
        />
      )}

      {photoModalOpen && (
        <PhotoUploadModal
          key={selectedKosForPhotos?.id}
          isOpen={photoModalOpen}
          onClose={() => setPhotoModalOpen(false)}
          kos={selectedKosForPhotos}
          onPhotosUpdated={() => fetchMyKos()}
        />
      )}

      {/* Accessible Delete Confirmation Modal */}
      <AnimatedModal
        isOpen={Boolean(kosToDelete)}
        onClose={() => {
          if (!deleteLoading) {
            setKosToDelete(null);
            setDeleteError('');
          }
        }}
        title="Hapus Properti Kos"
        subtitle={kosToDelete?.name}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]">
              <FiTrash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
              Yakin ingin menghapus properti{' '}
              <strong className="font-bold text-[var(--jk-ink)]">
                &quot;{kosToDelete?.name}&quot;
              </strong>
              ? Seluruh kamar dan foto yang terhubung juga akan dihapus permanen.
            </p>
          </div>

          {deleteError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-medium text-[var(--jk-danger-text)]"
            >
              {deleteError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--jk-cream-300)] pt-4">
            <button
              type="button"
              onClick={() => {
                setKosToDelete(null);
                setDeleteError('');
              }}
              disabled={deleteLoading}
              className="jk-btn-outline text-xs sm:text-sm"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteKos}
              disabled={deleteLoading}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-[var(--jk-danger-fill)] px-4 py-2 text-xs font-bold text-white transition-colors hover:opacity-90 disabled:opacity-50 sm:text-sm"
            >
              <FiTrash2 className="h-4 w-4" aria-hidden="true" />
              <span>{deleteLoading ? 'Menghapus...' : 'Hapus Properti'}</span>
            </button>
          </div>
        </div>
      </AnimatedModal>
    </div>
  );
}
