import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { FiTrash2, FiUploadCloud, FiLink } from 'react-icons/fi';
import AnimatedModal from '../../../components/common/AnimatedModal';
import api from '../../../services/api';
import { getPhotoUrl } from '../../../utils/imageUrl';

const UPLOAD_TABS = [
  { id: 'file', label: 'File Lokal' },
  { id: 'url', label: 'Tautan URL' },
];

function PhotoUploadContent({ kos, onClose, onPhotosUpdated }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [urlInput, setUrlInput] = useState('');
  const [activeTab, setActiveTab] = useState('file');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const kosId = kos.id;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get(`/kos/${kosId}`);
        if (active) {
          setPhotos(res.data?.kos?.photos || []);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat galeri foto');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [kosId, refreshTick]);

  const triggerRefresh = () => {
    setLoading(true);
    setRefreshTick((n) => n + 1);
  };

  const handleFileChange = (e) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const handleUploadFiles = async (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) return;

    setUploading(true);
    setError('');
    try {
      const data = new FormData();
      for (const file of selectedFiles) {
        data.append('photos', file);
      }

      await api.post(`/kos/${kos.id}/photos`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSelectedFiles([]);
      triggerRefresh();
      if (onPhotosUpdated) onPhotosUpdated();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Gagal mengunggah foto. Pastikan ukuran kurang dari 5MB dan format JPG, PNG, atau WebP.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleUploadUrl = async (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;

    setUploading(true);
    setError('');
    try {
      await api.post(`/kos/${kos.id}/photos`, {
        photo_url: urlInput.trim(),
      });

      setUrlInput('');
      triggerRefresh();
      if (onPhotosUpdated) onPhotosUpdated();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal menambahkan tautan foto');
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    setDeletingId(photoId);
    setError('');
    try {
      await api.delete(`/kos/${kos.id}/photos/${photoId}`);
      setConfirmDeleteId(null);
      triggerRefresh();
      if (onPhotosUpdated) onPhotosUpdated();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal menghapus foto');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          {error}
        </div>
      )}

      {/* Upload Box */}
      <div className="space-y-3.5 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--jk-ink)]">Unggah Foto Baru</span>
          <div
            role="tablist"
            aria-label="Sumber unggah foto"
            className="inline-flex rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] p-1 text-xs font-semibold"
          >
            {UPLOAD_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative min-h-8 rounded-[8px] px-3 py-1 transition ${
                    isActive
                      ? 'text-[var(--jk-ink)]'
                      : 'text-[var(--jk-muted)] hover:text-[var(--jk-ink)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="photo-upload-tab"
                      className="absolute inset-0 rounded-[8px] bg-[var(--jk-cream-50)] shadow-[var(--jk-shadow-sm)]"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'file' ? (
          <form onSubmit={handleUploadFiles} className="space-y-3">
            <label
              htmlFor="kos-photo-files"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-200)]/65 px-4 py-6 text-center transition hover:border-[var(--jk-sage-600)] hover:bg-[var(--jk-sage-50)]"
            >
              <FiUploadCloud className="h-7 w-7 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[var(--jk-ink)]">
                  Pilih satu atau beberapa foto dari perangkat
                </p>
                <p className="text-[11px] text-[var(--jk-muted)]">
                  Format JPG, PNG, atau WebP (maks. 5 MB per file)
                </p>
              </div>
              <input
                id="kos-photo-files"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {selectedFiles.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-3.5 py-2.5">
                <span className="jk-tabular text-xs font-semibold text-[var(--jk-sage-900)]">
                  {selectedFiles.length} file siap diunggah
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedFiles([])}
                    className="min-h-9 rounded-[8px] px-2.5 text-xs font-semibold text-[var(--jk-muted)] hover:text-[var(--jk-ink)]"
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="jk-btn-primary min-h-9 px-4 text-xs font-bold disabled:opacity-50"
                  >
                    {uploading ? 'Mengunggah...' : 'Unggah Sekarang'}
                  </button>
                </div>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleUploadUrl} className="space-y-2">
            <label
              htmlFor="kos-photo-url-input"
              className="block text-xs font-semibold text-[var(--jk-ink)]"
            >
              Alamat URL Foto
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <FiLink
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="kos-photo-url-input"
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-9 pr-3 text-xs text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
                />
              </div>
              <button
                type="submit"
                disabled={uploading || !urlInput.trim()}
                className="jk-btn-primary min-h-11 shrink-0 px-4 text-xs font-bold disabled:opacity-50"
              >
                {uploading ? 'Menambahkan...' : 'Tambah Foto'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Inline Delete Confirm */}
      {confirmDeleteId !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--jk-danger-fill)]/40 bg-[var(--jk-danger-bg)] p-3.5 text-xs text-[var(--jk-danger-text)]">
          <p className="font-semibold">Hapus foto ini dari galeri properti?</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deletingId === confirmDeleteId}
              onClick={() => handleDeletePhoto(confirmDeleteId)}
              className="min-h-9 rounded-[8px] bg-[var(--jk-danger-fill)] px-3 font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {deletingId === confirmDeleteId ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="jk-btn-outline min-h-9 px-3 font-semibold"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Galeri Grid */}
      <div>
        <h3 className="jk-label mb-3 text-[11px] text-[var(--jk-muted)]">
          Foto Tersimpan ({photos.length})
        </h3>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                aria-hidden="true"
                className="aspect-4/3 animate-pulse rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]"
              />
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] py-8 text-center">
            <p className="text-xs font-medium text-[var(--jk-muted)]">
              Belum ada foto untuk kos ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo, idx) => {
              const src = getPhotoUrl(photo.photo_url);
              return (
                <div
                  key={photo.id}
                  className="group relative aspect-4/3 overflow-hidden rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
                >
                  <img
                    src={src}
                    alt={`Foto ${kos.name} #${idx + 1}`}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  {idx === 0 && (
                    <span className="absolute left-2 top-2 rounded-[6px] bg-[var(--jk-wood-500)] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                      Foto Utama
                    </span>
                  )}
                  {photo.room_id && (
                    <span className="absolute bottom-2 left-2 rounded-[6px] bg-[var(--jk-sage-900)]/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Kamar #{photo.room_id}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(photo.id)}
                    className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--jk-danger-fill)] text-white shadow-sm transition hover:opacity-90 sm:opacity-90 sm:group-hover:opacity-100"
                    title="Hapus foto"
                    aria-label={`Hapus foto ${idx + 1}`}
                  >
                    <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex justify-end border-t border-[var(--jk-cream-300)] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="jk-btn-outline min-h-11 px-5 text-xs font-bold"
        >
          Selesai
        </button>
      </div>
    </div>
  );
}

export default function PhotoUploadModal({ isOpen, onClose, kos, onPhotosUpdated }) {
  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && kos)}
      onClose={onClose}
      title="Galeri Foto Properti"
      subtitle={kos ? `${kos.name} · Foto tampil di pencarian dan halaman detail kos` : ''}
      maxWidthClass="max-w-2xl"
    >
      {kos && (
        <PhotoUploadContent
          key={kos.id}
          kos={kos}
          onClose={onClose}
          onPhotosUpdated={onPhotosUpdated}
        />
      )}
    </AnimatedModal>
  );
}
