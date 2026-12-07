import { useEffect, useId, useRef, useState } from 'react';
import { FiCheck, FiMapPin, FiSearch, FiX } from 'react-icons/fi';
import {
  CAMPUS_PRESETS,
  DEFAULT_FACILITIES,
  JAMBI_DISTRICTS,
} from './kosSearchConstants';

export default function NavbarKosSearchPanel({
  initialState,
  availableFacilities = DEFAULT_FACILITIES,
  onApply,
  onResetAll,
  onClose,
}) {
  const idPrefix = useId();
  const keywordInputRef = useRef(null);

  const [keyword, setKeyword] = useState(initialState.keyword || '');
  const [district, setDistrict] = useState(initialState.district || '');
  const [type, setType] = useState(initialState.type || '');
  const [campus, setCampus] = useState(initialState.campus || 'Semua Lokasi');
  const [minPrice, setMinPrice] = useState(initialState.minPrice || '');
  const [maxPrice, setMaxPrice] = useState(initialState.maxPrice || '');
  const [payPeriod, setPayPeriod] = useState(initialState.payPeriod || '');
  const [facilityIds, setFacilityIds] = useState(initialState.facilityIds || []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      keywordInputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleFacility = (facId) => {
    setFacilityIds((prev) =>
      prev.includes(facId) ? prev.filter((id) => id !== facId) : [...prev, facId]
    );
  };

  const activeCount =
    (keyword.trim() ? 1 : 0) +
    (district ? 1 : 0) +
    (type ? 1 : 0) +
    (campus && campus !== 'Semua Lokasi' ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (payPeriod ? 1 : 0) +
    facilityIds.length;

  const handleSubmit = (e) => {
    e.preventDefault();
    onApply({
      keyword: keyword.trim(),
      district,
      type,
      campus,
      minPrice,
      maxPrice,
      payPeriod,
      facilityIds,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-106px)] flex-col overflow-hidden">
      {/* Top Primary Search Row */}
      <div className="border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div>
            <p className="jk-label text-[var(--jk-sage-700)]">Pencarian hunian Jambi</p>
            <h2
              id="navbar-kos-search-title"
              className="jk-display text-lg font-semibold leading-tight text-[var(--jk-ink)] sm:text-xl"
            >
              Cari Kos Sesuai Kriteria Anda
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu pencarian kos"
            className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-cream-border)] hover:bg-[var(--jk-sage-50)]"
          >
            <FiX className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="md:col-span-7">
            <label htmlFor={`${idPrefix}-keyword`} className="sr-only">
              Kata kunci nama kos, kawasan, atau kampus
            </label>
            <div className="relative">
              <FiSearch
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-wood-500)]"
                aria-hidden="true"
              />
              <input
                ref={keywordInputRef}
                id={`${idPrefix}-keyword`}
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Contoh: Mendalo, UNJA, Telanaipura, atau nama kos..."
                className="min-h-11 w-full rounded-[11px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-10 pr-9 text-sm font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
              />
              {keyword && (
                <button
                  type="button"
                  onClick={() => setKeyword('')}
                  aria-label="Hapus kata kunci"
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--jk-muted)] hover:bg-[var(--jk-cream-200)] hover:text-[var(--jk-ink)]"
                >
                  <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-5">
            <label htmlFor={`${idPrefix}-district`} className="sr-only">
              Kecamatan di Jambi
            </label>
            <div className="relative">
              <FiMapPin
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-sage-700)]"
                aria-hidden="true"
              />
              <select
                id={`${idPrefix}-district`}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="min-h-11 w-full rounded-[11px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-10 pr-3 text-sm font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Kecamatan di Jambi</option>
                {JAMBI_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Complete Filter Body (2 columns on desktop, 1 column on mobile) */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Left Column: Campus Proximity + Type + Price */}
          <div className="space-y-5 md:col-span-6">
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                Jarak terdekat dari kampus atau pusat kota
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {CAMPUS_PRESETS.map((preset) => {
                  const active = campus === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCampus(preset.label)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--jk-wood-500)] bg-[var(--jk-wood-500)] text-white'
                          : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]'
                      }`}
                    >
                      {preset.lat !== null && (
                        <FiMapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2 border-t border-[var(--jk-cream-300)] pt-4">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                Tipe hunian
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { value: '', label: 'Semua' },
                  { value: 'putra', label: 'Putra' },
                  { value: 'putri', label: 'Putri' },
                  { value: 'campur', label: 'Campur' },
                ].map((opt) => {
                  const active = type === opt.value;
                  return (
                    <button
                      key={opt.value || 'all'}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setType(opt.value)}
                      className={`min-h-10 rounded-[10px] border px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-600)] text-white'
                          : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-2.5 border-t border-[var(--jk-cream-300)] pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                Rentang harga sewa (Rp)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor={`${idPrefix}-min-price`}
                    className="mb-1 block text-xs font-semibold text-[var(--jk-ink-body)]"
                  >
                    Minimum
                  </label>
                  <input
                    id={`${idPrefix}-min-price`}
                    type="number"
                    step="50000"
                    min="0"
                    placeholder="400000"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="jk-tabular min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-max-price`}
                    className="mb-1 block text-xs font-semibold text-[var(--jk-ink-body)]"
                  >
                    Maksimum
                  </label>
                  <input
                    id={`${idPrefix}-max-price`}
                    type="number"
                    step="50000"
                    min="0"
                    placeholder="1500000"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="jk-tabular min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { max: '600000', label: 'Maks. 600rb' },
                  { max: '1000000', label: 'Maks. 1 Juta' },
                  { max: '1500000', label: 'Maks. 1,5 Juta' },
                ].map((preset) => {
                  const active = String(maxPrice) === preset.max && !minPrice;
                  return (
                    <button
                      key={preset.max}
                      type="button"
                      onClick={() => {
                        setMinPrice('');
                        setMaxPrice(active ? '' : preset.max);
                      }}
                      className={`jk-tabular min-h-8 rounded-full border px-3 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-100)] text-[var(--jk-ink)]'
                          : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] text-[var(--jk-muted)] hover:border-[var(--jk-sage-border)] hover:text-[var(--jk-ink)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Pay Period + Required Facilities */}
          <div className="space-y-5 border-t border-[var(--jk-cream-300)] pt-4 md:col-span-6 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                Periode pembayaran
              </legend>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: '', label: 'Semua Periode' },
                  { value: 'bulanan', label: 'Bulanan' },
                  { value: 'tahunan', label: 'Tahunan' },
                ].map((p) => {
                  const checked = payPeriod === p.value;
                  return (
                    <label
                      key={p.value || 'all'}
                      className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border px-3.5 py-1.5 text-xs font-semibold ${
                        checked
                          ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-100)] text-[var(--jk-ink)]'
                          : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] text-[var(--jk-ink-body)] hover:bg-[var(--jk-cream-100)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${idPrefix}-pay_period`}
                        value={p.value}
                        checked={checked}
                        onChange={() => setPayPeriod(p.value)}
                        className="h-4 w-4 accent-[var(--jk-wood-500)]"
                      />
                      <span>{p.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="space-y-2 border-t border-[var(--jk-cream-300)] pt-4">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                Fasilitas wajib tersedia
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {availableFacilities.map((fac) => {
                  const checked = facilityIds.includes(fac.id);
                  return (
                    <label
                      key={fac.id}
                      className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-1.5 text-xs transition-colors ${
                        checked
                          ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-100)] font-bold text-[var(--jk-ink)]'
                          : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] font-medium text-[var(--jk-ink-body)] hover:bg-[var(--jk-cream-100)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFacility(fac.id)}
                        className="h-4 w-4 shrink-0 rounded accent-[var(--jk-wood-500)]"
                      />
                      <span className="truncate">{fac.name}</span>
                      {checked && (
                        <FiCheck
                          className="ml-auto h-3.5 w-3.5 shrink-0 text-[var(--jk-sage-700)]"
                          aria-hidden="true"
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </div>
      </div>

      {/* Sticky Panel Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onResetAll}
          className="min-h-10 rounded-[10px] px-2.5 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
        >
          Reset Semua
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="jk-btn-outline min-h-10 px-4 py-2 text-xs"
          >
            Tutup
          </button>
          <button type="submit" className="jk-btn-primary min-h-10 px-5 py-2 text-xs sm:text-sm">
            <FiSearch className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{activeCount > 0 ? `Cari Kos (${activeCount} Filter)` : 'Terapkan & Cari Kos'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
