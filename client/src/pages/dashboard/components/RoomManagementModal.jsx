import { useState, useEffect } from 'react';
import { FiCheck, FiX, FiPlus, FiLayers, FiEdit2, FiTrash2 } from 'react-icons/fi';
import AnimatedModal from '../../../components/common/AnimatedModal';
import api from '../../../services/api';
import { formatCurrency } from '../../../utils/formatCurrency';
import { getPhotoUrl } from '../../../utils/imageUrl';

function RoomManagementContent({ kos, onClose, onRoomsUpdated }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [brokenImages, setBrokenImages] = useState({});

  const [formData, setFormData] = useState({
    room_number: '',
    price: '',
    pay_period: 'bulanan',
    is_available: true,
    description: '',
  });
  const [selectedPhotoFile, setSelectedPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const kosId = kos.id;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get(`/kos/${kosId}/rooms`);
        if (active) {
          setRooms(res.data?.rooms || []);
          setError('');
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat daftar kamar');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [kosId, refreshTick]);

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const triggerRefresh = () => {
    setLoading(true);
    setRefreshTick((n) => n + 1);
  };

  const handleOpenAddForm = () => {
    setEditingRoom(null);
    setFormData({
      room_number: '',
      price: '',
      pay_period: 'bulanan',
      is_available: true,
      description: '',
    });
    setSelectedPhotoFile(null);
    setPhotoPreview(null);
    setFormError('');
    setShowForm(true);
  };

  const handleOpenEditForm = (room) => {
    setEditingRoom(room);
    setFormData({
      room_number: room.room_number || '',
      price: room.price || '',
      pay_period: room.pay_period || 'bulanan',
      is_available: Boolean(room.is_available),
      description: room.description || '',
    });
    setSelectedPhotoFile(null);
    setPhotoPreview(room.photos?.[0]?.photo_url ? getPhotoUrl(room.photos[0].photo_url) : null);
    setFormError('');
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingRoom(null);
    setSelectedPhotoFile(null);
    setPhotoPreview(null);
    setFormError('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleToggleAvailability = async (room) => {
    setActionError('');
    try {
      await api.put(`/kos/${kos.id}/rooms/${room.id}`, {
        is_available: !room.is_available,
      });
      triggerRefresh();
      if (onRoomsUpdated) onRoomsUpdated();
    } catch (err) {
      setActionError(err.response?.data?.error || 'Gagal mengubah status kamar');
    }
  };

  const handleDeleteRoom = async (room) => {
    setDeletingId(room.id);
    setActionError('');
    try {
      await api.delete(`/kos/${kos.id}/rooms/${room.id}`);
      setConfirmDeleteRoom(null);
      triggerRefresh();
      if (onRoomsUpdated) onRoomsUpdated();
    } catch (err) {
      setActionError(err.response?.data?.error || 'Gagal menghapus kamar');
    } finally {
      setDeletingId(null);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.price || parseFloat(formData.price) <= 0) {
      setFormError('Harga kamar harus angka positif.');
      return;
    }

    setFormSubmitting(true);
    try {
      const data = new FormData();
      if (formData.room_number) data.append('room_number', formData.room_number.trim());
      data.append('price', parseFloat(formData.price));
      data.append('pay_period', formData.pay_period);
      data.append('is_available', formData.is_available ? 'true' : 'false');
      if (formData.description) data.append('description', formData.description.trim());
      if (selectedPhotoFile) {
        data.append('photo', selectedPhotoFile);
      }

      if (editingRoom) {
        await api.put(`/kos/${kos.id}/rooms/${editingRoom.id}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await api.post(`/kos/${kos.id}/rooms`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      handleCloseForm();
      triggerRefresh();
      if (onRoomsUpdated) onRoomsUpdated();
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        'Gagal menyimpan kamar. Silakan coba lagi.';
      setFormError(msg);
    } finally {
      setFormSubmitting(false);
    }
  };

  const availableCount = rooms.filter((r) => r.is_available).length;

  return (
    <div className="space-y-4 text-left">
      {/* Live stats strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-4 py-2.5 text-xs">
        <span className="jk-tabular font-semibold text-[var(--jk-sage-900)]">
          Total {rooms.length} kamar terdaftar ({availableCount} tersedia)
        </span>
        {!showForm && (
          <button
            type="button"
            onClick={handleOpenAddForm}
            className="jk-btn-primary inline-flex min-h-10 items-center gap-1.5 px-3.5 text-xs font-bold"
          >
            <FiPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Kamar</span>
          </button>
        )}
      </div>

      {(error || actionError) && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          {error || actionError}
        </div>
      )}

      {/* Inline delete confirmation */}
      {confirmDeleteRoom && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--jk-danger-fill)]/40 bg-[var(--jk-danger-bg)] p-3.5 text-xs text-[var(--jk-danger-text)]">
          <p className="font-semibold">
            Hapus kamar{' '}
            <strong>{confirmDeleteRoom.room_number || `#${confirmDeleteRoom.id}`}</strong>? Tindakan
            ini tidak dapat dibatalkan.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deletingId === confirmDeleteRoom.id}
              onClick={() => handleDeleteRoom(confirmDeleteRoom)}
              className="min-h-9 rounded-[8px] bg-[var(--jk-danger-fill)] px-3 font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {deletingId === confirmDeleteRoom.id ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteRoom(null)}
              className="jk-btn-outline min-h-9 px-3 font-semibold"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Sub-view: Form Tambah/Edit Kamar */}
      {showForm && (
        <form
          onSubmit={handleFormSubmit}
          className="space-y-4 rounded-[14px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] pb-2.5">
            <h3 className="text-sm font-bold text-[var(--jk-ink)]">
              {editingRoom ? 'Edit Kamar' : 'Tambah Kamar Baru'}
            </h3>
            <button
              type="button"
              onClick={handleCloseForm}
              className="min-h-9 rounded-[8px] px-2.5 text-xs font-semibold text-[var(--jk-muted)] hover:bg-[var(--jk-cream-200)] hover:text-[var(--jk-ink)]"
            >
              Kembali ke Daftar
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-2.5 text-xs font-semibold text-[var(--jk-danger-text)]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="room-form-number"
                className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
              >
                Nomor / Nama Kamar
              </label>
              <input
                id="room-form-number"
                type="text"
                value={formData.room_number}
                onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                placeholder="Contoh: Kamar 101, VIP A, Melati 1"
                className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
              />
            </div>

            <div>
              <label
                htmlFor="room-form-price"
                className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
              >
                Harga Sewa (Rp){' '}
                <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="room-form-price"
                type="number"
                step="1000"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="Contoh: 650000"
                className="jk-tabular min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 font-mono text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="room-form-period"
                className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
              >
                Periode Bayar
              </label>
              <select
                id="room-form-period"
                value={formData.pay_period}
                onChange={(e) => setFormData({ ...formData, pay_period: e.target.value })}
                className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
              >
                <option value="bulanan">Bulanan</option>
                <option value="tahunan">Tahunan</option>
              </select>
            </div>

            <div className="flex items-center sm:pt-6">
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--jk-ink)]">
                <input
                  type="checkbox"
                  checked={formData.is_available}
                  onChange={(e) => setFormData({ ...formData, is_available: e.target.checked })}
                  className="h-4 w-4 rounded accent-[var(--jk-sage-600)]"
                />
                <span>Kamar Tersedia untuk Disewa</span>
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="room-form-desc"
              className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
            >
              Deskripsi / Fasilitas Kamar
            </label>
            <textarea
              id="room-form-desc"
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Kamar 3x3 meter, ventilasi baik, kasur busa + lemari baju..."
              className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
            />
          </div>

          {/* Upload Foto Kamar */}
          <div>
            <label
              htmlFor="room-form-photo"
              className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
            >
              Foto Kamar (Opsional)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Pratinjau foto kamar"
                  className="h-16 w-16 rounded-[10px] border border-[var(--jk-cream-300)] object-cover"
                />
              )}
              <input
                id="room-form-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="text-xs text-[var(--jk-muted)] file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-[10px] file:border file:border-[var(--jk-sage-border)] file:bg-[var(--jk-sage-100)] file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-[var(--jk-sage-700)] hover:file:bg-[var(--jk-sage-200)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleCloseForm}
              className="jk-btn-outline min-h-10 px-4 text-xs font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={formSubmitting}
              className="jk-btn-primary min-h-10 px-4 text-xs font-bold disabled:opacity-50"
            >
              {formSubmitting ? 'Menyimpan...' : editingRoom ? 'Simpan Perubahan' : 'Tambah Kamar'}
            </button>
          </div>
        </form>
      )}

      {/* List Kamar */}
      {loading ? (
        <div className="space-y-2.5" aria-busy="true">
          {[1, 2].map((i) => (
            <div
              key={i}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]"
            />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] py-10 text-center">
          <p className="text-sm font-bold text-[var(--jk-ink)]">Belum ada kamar yang didaftarkan</p>
          <p className="mt-1 text-xs text-[var(--jk-muted)]">
            Klik tombol &ldquo;Tambah Kamar&rdquo; di atas untuk menambahkan unit kamar pertama.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--jk-cream-300)] overflow-hidden rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]">
          {rooms.map((room) => {
            const rawUrl = room.photos?.[0]?.photo_url;
            const photoSrc = rawUrl && !brokenImages[room.id] ? getPhotoUrl(rawUrl) : null;

            return (
              <div
                key={room.id}
                className="flex flex-col justify-between gap-3 p-4 transition hover:bg-[var(--jk-cream-50)] sm:flex-row sm:items-center"
              >
                <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:flex-1">
                  {photoSrc ? (
                    <img
                      src={photoSrc}
                      alt={room.room_number || 'Foto kamar'}
                      onError={() => setBrokenImages((prev) => ({ ...prev, [room.id]: true }))}
                      className="h-14 w-14 shrink-0 rounded-[10px] border border-[var(--jk-cream-300)] object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
                      <FiLayers className="h-5 w-5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-[var(--jk-ink)]">
                        {room.room_number || `Kamar #${room.id}`}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleToggleAvailability(room)}
                        className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                          room.is_available
                            ? 'border-[var(--jk-sage-border)] bg-[var(--jk-success-bg)] text-[var(--jk-success-text)] hover:bg-[var(--jk-sage-200)]'
                            : 'border-[var(--jk-cream-border)] bg-[var(--jk-cream-200)] text-[var(--jk-muted)] hover:bg-[var(--jk-cream-300)]'
                        }`}
                        title="Klik untuk ubah ketersediaan"
                      >
                        {room.is_available ? (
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
                      </button>
                    </div>
                    <p className="jk-tabular mt-0.5 text-xs font-bold text-[var(--jk-wood-500)]">
                      {formatCurrency(room.price)}
                      <span className="font-normal text-[var(--jk-muted)]">
                        {' '}
                        / {room.pay_period}
                      </span>
                    </p>
                    {room.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-[var(--jk-muted)]">
                        {room.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => handleOpenEditForm(room)}
                    className="jk-btn-outline inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-bold"
                  >
                    <FiEdit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteRoom(room)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-3 text-xs font-bold text-[var(--jk-danger-text)] hover:opacity-90"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div className="flex justify-end border-t border-[var(--jk-cream-300)] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="jk-btn-outline min-h-11 px-5 text-xs font-bold"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}

export default function RoomManagementModal({ isOpen, onClose, kos, onRoomsUpdated }) {
  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && kos)}
      onClose={onClose}
      title="Kelola Unit Kamar"
      subtitle={kos ? kos.name : ''}
      maxWidthClass="max-w-3xl"
    >
      {kos && (
        <RoomManagementContent
          key={kos.id}
          kos={kos}
          onClose={onClose}
          onRoomsUpdated={onRoomsUpdated}
        />
      )}
    </AnimatedModal>
  );
}
