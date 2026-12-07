import { useState, useEffect, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { renderToStaticMarkup } from 'react-dom/server';
import { FiMapPin, FiCrosshair, FiLayers, FiCamera, FiCheckCircle } from 'react-icons/fi';
import AnimatedModal from '../../../components/common/AnimatedModal';
import api from '../../../services/api';

const JAMBI_DISTRICTS = [
  'Jambi Luar Kota',
  'Telanaipura',
  'Danau Teluk',
  'Pasar Jambi',
  'Kotabaru',
  'Jelutung',
  'Danau Sipin',
  'Alam Barajo',
  'Jambi Timur',
  'Jambi Selatan',
  'Pelayangan',
  'Muara Bulian',
];

const PRESET_COORDS = [
  { label: 'UNJA Mendalo', lat: -1.614, lng: 103.52 },
  { label: 'UIN STS', lat: -1.6065, lng: 103.5095 },
  { label: 'UNBARI', lat: -1.6045, lng: 103.593 },
  { label: 'WTC Pasar', lat: -1.592, lng: 103.618 },
];

const PIN_SVG_HTML = renderToStaticMarkup(
  <FiMapPin style={{ width: 17, height: 17, color: '#FBF7F0', strokeWidth: 2.5 }} />
);

function MapClickHandler({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    },
  });
  return null;
}

function MapSizeInvalidator() {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [map]);
  return null;
}

function DraggableMarker({ lat, lng, onDragEnd }) {
  const markerRef = useRef(null);

  const pinIcon = useMemo(
    () =>
      L.divIcon({
        className: '',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:#7E4F29;border:3px solid #FBF7F0;box-shadow:0 4px 12px rgba(46,34,24,0.32)">${PIN_SVG_HTML}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      }),
    []
  );

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker) {
          const pos = marker.getLatLng();
          onDragEnd(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        }
      },
    }),
    [onDragEnd]
  );

  return (
    <Marker
      draggable
      position={[lat, lng]}
      ref={markerRef}
      eventHandlers={eventHandlers}
      icon={pinIcon}
    />
  );
}

function FlyToUpdater({ lat, lng }) {
  const map = useMap();
  const prevRef = useRef({ lat, lng });

  useEffect(() => {
    if (lat && lng && (lat !== prevRef.current.lat || lng !== prevRef.current.lng)) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 15), { duration: 0.7 });
      prevRef.current = { lat, lng };
    }
  }, [lat, lng, map]);

  return null;
}

function KosFormContent({ initialData, isEdit, onClose, onSuccess }) {
  const initialFacIds = initialData?.facilities
    ? initialData.facilities.map((f) => (typeof f === 'object' ? f.id : f))
    : [];

  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    type: initialData?.type || 'campur',
    district: initialData?.district || 'Jambi Luar Kota',
    address: initialData?.address || '',
    latitude: initialData?.latitude !== undefined ? initialData.latitude : -1.614,
    longitude: initialData?.longitude !== undefined ? initialData.longitude : 103.52,
    description: initialData?.description || '',
    status: initialData?.status || 'active',
    facility_ids: initialFacIds,
  });

  const [availableFacilities, setAvailableFacilities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [createdKos, setCreatedKos] = useState(null);

  useEffect(() => {
    let active = true;
    async function fetchFacilities() {
      try {
        const res = await api.get('/kos/facilities');
        if (active && res.data?.facilities) {
          setAvailableFacilities(res.data.facilities);
        }
      } catch (err) {
        console.error('Gagal mengambil daftar fasilitas', err);
      }
    }
    fetchFacilities();
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFacilityToggle = (facId) => {
    setFormData((prev) => {
      const exists = prev.facility_ids.includes(facId);
      const nextIds = exists
        ? prev.facility_ids.filter((id) => id !== facId)
        : [...prev.facility_ids, facId];
      return { ...prev, facility_ids: nextIds };
    });
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation tidak didukung oleh browser Anda');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        setGeoLoading(false);
      },
      () => {
        setError('Gagal membaca lokasi saat ini. Silakan pilih titik acuan atau isi manual.');
        setGeoLoading(false);
      },
      { timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim() || formData.name.length < 3) {
      setError('Nama kos minimal 3 karakter.');
      return;
    }
    if (!formData.address.trim() || formData.address.length < 5) {
      setError('Alamat lengkap kos minimal 5 karakter.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        type: formData.type,
        district: formData.district,
        address: formData.address.trim(),
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
        description: formData.description.trim() || null,
        facility_ids: formData.facility_ids,
        status: formData.status,
      };

      let res;
      if (isEdit) {
        res = await api.put(`/kos/${initialData.id}`, payload);
        onSuccess(res.data?.kos);
        onClose();
      } else {
        res = await api.post('/kos', payload);
        onSuccess(res.data?.kos);
        setCreatedKos(res.data?.kos);
      }
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        'Gagal menyimpan data kos. Silakan coba lagi.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (createdKos) {
    return (
      <div className="space-y-6 py-4 text-center">
        <div className="space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
            <FiCheckCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
            Kos Berhasil Didaftarkan
          </h3>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--jk-muted)]">
            Properti <strong className="text-[var(--jk-ink)]">&ldquo;{createdKos.name}&rdquo;</strong>{' '}
            telah terdaftar. Langkah selanjutnya, tambahkan unit kamar dan foto agar kos Anda siap
            ditemukan pencari kos.
          </p>
        </div>

        <div className="mx-auto grid max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              window.setTimeout(() => {
                if (typeof window.__jejakos_openRooms === 'function') {
                  window.__jejakos_openRooms(createdKos);
                }
              }, 120);
            }}
            className="jk-btn-primary flex min-h-11 items-center justify-center gap-2 px-4 text-xs font-bold"
          >
            <FiLayers className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Kamar Sekarang</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              window.setTimeout(() => {
                if (typeof window.__jejakos_openPhotos === 'function') {
                  window.__jejakos_openPhotos(createdKos);
                }
              }, 120);
            }}
            className="jk-btn-outline flex min-h-11 items-center justify-center gap-2 px-4 text-xs font-bold"
          >
            <FiCamera className="h-4 w-4" aria-hidden="true" />
            <span>Unggah Foto Kos</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-10 px-3 text-xs font-semibold text-[var(--jk-muted)] underline underline-offset-4 hover:text-[var(--jk-ink)]"
        >
          Lewati, tambahkan nanti
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-left">
      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          {error}
        </div>
      )}

      {/* Nama Kos */}
      <div>
        <label
          htmlFor="kos-form-name"
          className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
        >
          Nama Kos{' '}
          <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
            *
          </span>
        </label>
        <input
          id="kos-form-name"
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="Contoh: Kos Putri Melati UNJA"
          className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
          required
        />
      </div>

      {/* Tipe & Kecamatan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="kos-form-type"
            className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
          >
            Tipe Kos{' '}
            <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id="kos-form-type"
            name="type"
            value={formData.type}
            onChange={handleChange}
            className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2 text-sm text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
          >
            <option value="putra">Khusus Putra</option>
            <option value="putri">Khusus Putri</option>
            <option value="campur">Campur</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="kos-form-district"
            className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
          >
            Kecamatan{' '}
            <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id="kos-form-district"
            name="district"
            value={formData.district}
            onChange={handleChange}
            className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2 text-sm text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
          >
            {JAMBI_DISTRICTS.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Alamat Lengkap */}
      <div>
        <label
          htmlFor="kos-form-address"
          className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
        >
          Alamat Lengkap{' '}
          <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
            *
          </span>
        </label>
        <textarea
          id="kos-form-address"
          name="address"
          rows={2}
          value={formData.address}
          onChange={handleChange}
          placeholder="Jl. Lintas Sumatera, Lr. Nirwana No. 12, Mendalo Darat"
          className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
          required
        />
      </div>

      {/* Koordinat & Peta Interaktif */}
      <div className="space-y-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--jk-ink)]">
            Koordinat Lokasi (Peta &amp; Jarak){' '}
            <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
              *
            </span>
          </span>
          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={geoLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[8px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-3 text-xs font-bold text-[var(--jk-sage-700)] hover:bg-[var(--jk-sage-200)] disabled:opacity-50"
          >
            <FiCrosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{geoLoading ? 'Mendeteksi...' : 'Gunakan Lokasi Saya'}</span>
          </button>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--jk-muted)]">
          <span className="font-semibold">Titik Cepat Jambi:</span>
          {PRESET_COORDS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  latitude: p.lat,
                  longitude: p.lng,
                }))
              }
              className="min-h-8 rounded-[8px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] px-2.5 py-1 font-semibold text-[var(--jk-ink-body)] hover:border-[var(--jk-sage-600)] hover:text-[var(--jk-sage-700)]"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Interactive Map Picker */}
        <div
          className="jk-map-warm overflow-hidden rounded-[12px] border border-[var(--jk-cream-border)]"
          style={{ height: 260 }}
        >
          <MapContainer
            center={[Number(formData.latitude) || -1.614, Number(formData.longitude) || 103.52]}
            zoom={15}
            style={{ height: '100%', width: '100%' }}
            scrollWheelZoom
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapSizeInvalidator />
            <MapClickHandler
              onLocationSelect={(lat, lng) =>
                setFormData((prev) => ({ ...prev, latitude: lat, longitude: lng }))
              }
            />
            <DraggableMarker
              lat={Number(formData.latitude) || -1.614}
              lng={Number(formData.longitude) || 103.52}
              onDragEnd={(lat, lng) =>
                setFormData((prev) => ({ ...prev, latitude: lat, longitude: lng }))
              }
            />
            <FlyToUpdater lat={Number(formData.latitude)} lng={Number(formData.longitude)} />
          </MapContainer>
        </div>
        <p className="text-[11px] text-[var(--jk-muted)]">
          Klik pada peta atau geser pin untuk menentukan lokasi kos, atau pilih titik cepat di atas.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="kos-form-lat"
              className="mb-1 block text-[11px] font-semibold text-[var(--jk-ink-body)]"
            >
              Latitude
            </label>
            <input
              id="kos-form-lat"
              type="number"
              step="any"
              name="latitude"
              value={formData.latitude}
              onChange={handleChange}
              className="jk-tabular min-h-10 w-full rounded-[8px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 font-mono text-xs text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
              required
            />
          </div>
          <div>
            <label
              htmlFor="kos-form-lng"
              className="mb-1 block text-[11px] font-semibold text-[var(--jk-ink-body)]"
            >
              Longitude
            </label>
            <input
              id="kos-form-lng"
              type="number"
              step="any"
              name="longitude"
              value={formData.longitude}
              onChange={handleChange}
              className="jk-tabular min-h-10 w-full rounded-[8px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 font-mono text-xs text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
              required
            />
          </div>
        </div>
      </div>

      {/* Deskripsi */}
      <div>
        <label
          htmlFor="kos-form-desc"
          className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
        >
          Deskripsi Fasilitas &amp; Lingkungan
        </label>
        <textarea
          id="kos-form-desc"
          name="description"
          rows={3}
          value={formData.description}
          onChange={handleChange}
          placeholder="Jelaskan kenyamanan, akses jalan, keamanan 24 jam, dan info pendukung lainnya..."
          className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
        />
      </div>

      {/* Status (edit mode) */}
      {isEdit && (
        <div>
          <label
            htmlFor="kos-form-status"
            className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
          >
            Status Listing
          </label>
          <select
            id="kos-form-status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2 text-sm text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
          >
            <option value="active">Aktif (Dapat Ditemukan)</option>
            <option value="inactive">Nonaktif (Disembunyikan Sementara)</option>
          </select>
        </div>
      )}

      {/* Fasilitas Checkboxes */}
      <fieldset className="space-y-2">
        <legend className="text-xs font-bold text-[var(--jk-ink)]">Pilihan Fasilitas Kos</legend>
        <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-2.5 sm:grid-cols-3">
          {availableFacilities.map((fac) => {
            const checked = formData.facility_ids.includes(fac.id);
            return (
              <label
                key={fac.id}
                className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-[8px] border px-2.5 py-1.5 text-xs transition ${
                  checked
                    ? 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] font-semibold text-[var(--jk-sage-900)]'
                    : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] text-[var(--jk-ink-body)] hover:border-[var(--jk-cream-border)]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleFacilityToggle(fac.id)}
                  className="h-4 w-4 rounded accent-[var(--jk-sage-600)]"
                />
                <span className="truncate">{fac.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Footer Submit */}
      <div className="flex items-center justify-end gap-3 border-t border-[var(--jk-cream-300)] pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="jk-btn-outline min-h-11 px-4 text-xs font-bold"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={loading}
          className="jk-btn-primary min-h-11 px-5 text-xs font-bold disabled:opacity-50"
        >
          {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Daftarkan Kos'}
        </button>
      </div>
    </form>
  );
}

export default function KosFormModal({ isOpen, onClose, onSuccess, initialData = null }) {
  const isEdit = Boolean(initialData?.id);

  return (
    <AnimatedModal
      isOpen={Boolean(isOpen)}
      onClose={onClose}
      title={isEdit ? 'Edit Properti Kos' : 'Tambah Kos Baru'}
      subtitle="Isi data detail kos Anda untuk dipublikasikan di JeJakos"
      maxWidthClass="max-w-2xl"
    >
      {isOpen && (
        <KosFormContent
          key={initialData?.id || 'create'}
          initialData={initialData}
          isEdit={isEdit}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </AnimatedModal>
  );
}
