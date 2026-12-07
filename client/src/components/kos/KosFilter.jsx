import { useState, useEffect, useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FiSearch, FiSliders, FiX } from 'react-icons/fi';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';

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
];

const CAMPUS_PRESETS = [
  { label: 'Semua Lokasi', lat: null, lng: null },
  { label: 'UNJA Mendalo', lat: -1.614, lng: 103.52 },
  { label: 'UIN STS Jambi', lat: -1.6065, lng: 103.5095 },
  { label: 'UNBARI Telanaipura', lat: -1.6045, lng: 103.593 },
  { label: 'WTC Pasar Jambi', lat: -1.592, lng: 103.618 },
];

const DEFAULT_FACILITIES = [
  { id: 1, name: 'WiFi' },
  { id: 2, name: 'AC' },
  { id: 3, name: 'Kamar Mandi Dalam' },
  { id: 7, name: 'Parkir Motor' },
  { id: 9, name: 'Dapur Bersama' },
  { id: 11, name: 'Listrik Termasuk' },
  { id: 13, name: 'CCTV 24 Jam' },
];

const TYPE_OPTIONS = [
  { value: 'putra', label: 'Khusus Putra' },
  { value: 'putri', label: 'Khusus Putri' },
  { value: 'campur', label: 'Campur' },
];

export default function KosFilter({ onSearch, initialValues = {}, variant = 'rail' }) {
  const idPrefix = useId();
  const shouldReduceMotion = useReducedMotion();
  const isDock = variant === 'dock';

  const [keyword, setKeyword] = useState(initialValues.q || initialValues.search || '');
  const [district, setDistrict] = useState(initialValues.district || '');
  const [type, setType] = useState(initialValues.type || '');
  const [minPrice, setMinPrice] = useState(initialValues.min_price || '');
  const [maxPrice, setMaxPrice] = useState(initialValues.max_price || '');
  const [payPeriod, setPayPeriod] = useState(initialValues.pay_period || '');
  const [selectedFacilities, setSelectedFacilities] = useState(
    initialValues.facility_ids
      ? String(initialValues.facility_ids)
          .split(',')
          .map((id) => parseInt(id, 10))
          .filter(Boolean)
      : []
  );
  const [selectedCampus, setSelectedCampus] = useState(initialValues.campus || 'Semua Lokasi');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [availableFacilities, setAvailableFacilities] = useState(DEFAULT_FACILITIES);

  useEffect(() => {
    let active = true;
    async function loadFacilities() {
      try {
        const res = await api.get('/kos/facilities');
        if (active && res.data?.facilities?.length) {
          setAvailableFacilities(res.data.facilities);
        }
      } catch {
        // Fallback to DEFAULT_FACILITIES
      }
    }
    loadFacilities();
    return () => {
      active = false;
    };
  }, []);

  const handleFacilityToggle = (facId) => {
    setSelectedFacilities((prev) =>
      prev.includes(facId) ? prev.filter((id) => id !== facId) : [...prev, facId]
    );
  };

  const handleCampusSelect = (preset) => {
    setSelectedCampus(preset.label);
  };

  const handleQuickTypeSelect = (selectedType) => {
    setType((prev) => (prev === selectedType ? '' : selectedType));
  };

  const handleQuickBudgetSelect = (max) => {
    setMaxPrice((prev) => (String(prev) === String(max) ? '' : String(max)));
  };

  const handleReset = () => {
    setKeyword('');
    setDistrict('');
    setType('');
    setMinPrice('');
    setMaxPrice('');
    setPayPeriod('');
    setSelectedFacilities([]);
    setSelectedCampus('Semua Lokasi');
  };

  const activeFilterCount =
    (type ? 1 : 0) +
    (district ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (payPeriod ? 1 : 0) +
    selectedFacilities.length +
    (selectedCampus !== 'Semua Lokasi' ? 1 : 0);

  const handleSubmit = (e) => {
    e?.preventDefault?.();
    const params = {};
    if (keyword.trim()) params.q = keyword.trim();
    if (district) params.district = district;
    if (type) params.type = type;
    if (minPrice) params.min_price = minPrice;
    if (maxPrice) params.max_price = maxPrice;
    if (payPeriod) params.pay_period = payPeriod;
    if (selectedFacilities.length > 0) {
      params.facility_ids = selectedFacilities.join(',');
    }

    const campus = CAMPUS_PRESETS.find((c) => c.label === selectedCampus);
    if (campus && campus.lat !== null && campus.lng !== null) {
      params.lat = campus.lat;
      params.lng = campus.lng;
      params.sort = 'nearest';
      params.campus = campus.label;
    }

    if (onSearch) {
      onSearch(params);
    }
  };

  const advancedPanelId = `${idPrefix}-advanced-filter`;

  return (
    <div
      className={
        isDock
          ? 'w-full rounded-[18px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)]/96 p-3.5 text-[var(--jk-ink)] shadow-[0_24px_60px_-20px_rgba(31,45,26,0.45)] sm:p-4'
          : 'w-full rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-4 text-[var(--jk-ink)] sm:p-5'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Primary Search Row */}
        <div
          className={
            isDock
              ? 'grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end'
              : 'grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end'
          }
        >
          <div className={isDock ? 'md:col-span-5' : 'sm:col-span-5'}>
            <label
              htmlFor={`${idPrefix}-q`}
              className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
            >
              Kawasan, kampus, atau nama kos
            </label>
            <div className="relative">
              <span
                className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[var(--jk-muted)]"
                aria-hidden="true"
              >
                <FiSearch className="h-4 w-4" />
              </span>
              <input
                id={`${idPrefix}-q`}
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Contoh: Mendalo, UNJA, Telanaipura"
                className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2.5 pl-10 pr-3 text-sm font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
              />
            </div>
          </div>

          <div className={isDock ? 'md:col-span-3' : 'sm:col-span-3'}>
            <label
              htmlFor={`${idPrefix}-district`}
              className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
            >
              Kecamatan
            </label>
            <select
              id={`${idPrefix}-district`}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2.5 text-sm font-medium text-[var(--jk-ink)]"
            >
              <option value="">Semua Kecamatan</option>
              {JAMBI_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className={`flex items-stretch gap-2 ${isDock ? 'md:col-span-4' : 'sm:col-span-4'}`}>
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
              aria-controls={advancedPanelId}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border px-3.5 text-xs font-bold ${
                showAdvanced || activeFilterCount > 0
                  ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-700)] text-white'
                  : 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-sage-100)]'
              }`}
            >
              <FiSliders className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="jk-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--jk-wood-500)] px-1 text-[11px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button type="submit" className="jk-btn-primary flex-1 text-sm">
              Cari Kos
            </button>
          </div>
        </div>

        {/* Quick filter controls */}
        <div
          className={`flex flex-wrap items-center gap-2 border-t pt-3 text-xs ${
            isDock ? 'border-[var(--jk-cream-300)]' : 'border-[var(--jk-sage-200)]'
          }`}
        >
          <span className="text-xs font-bold text-[var(--jk-sage-700)]">Filter cepat:</span>

          {TYPE_OPTIONS.map((item) => {
            const active = type === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => handleQuickTypeSelect(item.value)}
                className={`min-h-10 rounded-[10px] border px-3 py-1.5 text-xs font-semibold ${
                  active
                    ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-600)] text-white'
                    : isDock
                      ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]'
                      : 'border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-cream-100)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={String(maxPrice) === '600000'}
            onClick={() => handleQuickBudgetSelect(600000)}
            className={`jk-tabular min-h-10 rounded-[10px] border px-3 py-1.5 text-xs font-semibold ${
              String(maxPrice) === '600000'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-600)] text-white'
                : isDock
                  ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]'
                  : 'border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-cream-100)]'
            }`}
          >
            Maks. 600rb
          </button>

          <button
            type="button"
            aria-pressed={String(maxPrice) === '1000000'}
            onClick={() => handleQuickBudgetSelect(1000000)}
            className={`jk-tabular min-h-10 rounded-[10px] border px-3 py-1.5 text-xs font-semibold ${
              String(maxPrice) === '1000000'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-600)] text-white'
                : isDock
                  ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]'
                  : 'border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-cream-100)]'
            }`}
          >
            Maks. 1 Juta
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="ml-auto inline-flex min-h-10 items-center gap-1 rounded-[10px] px-2.5 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
            >
              <FiX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>

        {/* Expandable advanced filter drawer */}
        <AnimatePresence initial={false}>
          {showAdvanced && (
            <motion.div
              id={advancedPanelId}
              key="advanced-filter-panel"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{
                duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast,
                ease: JK_MOTION.easeStandard,
              }}
              className={`space-y-5 rounded-[14px] border p-4 ${
                isDock
                  ? 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)]'
                  : 'border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)]'
              }`}
            >
              <fieldset>
                <legend className="mb-2 text-xs font-bold text-[var(--jk-ink)]">
                  Hitung jarak terdekat dari kampus atau pusat kota Jambi
                </legend>
                <div className="flex flex-wrap gap-2">
                  {CAMPUS_PRESETS.map((preset) => {
                    const active = selectedCampus === preset.label;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleCampusSelect(preset)}
                        className={`min-h-11 rounded-[10px] border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? 'border-[var(--jk-wood-500)] bg-[var(--jk-wood-500)] text-white'
                            : 'border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-cream-100)]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-cream-50)] p-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`${idPrefix}-min-price`}
                    className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Harga minimum (Rp)
                  </label>
                  <input
                    id={`${idPrefix}-min-price`}
                    type="number"
                    step="50000"
                    min="0"
                    placeholder="Contoh: 400000"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="jk-tabular min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${idPrefix}-max-price`}
                    className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Harga maksimum (Rp)
                  </label>
                  <input
                    id={`${idPrefix}-max-price`}
                    type="number"
                    step="50000"
                    min="0"
                    placeholder="Contoh: 1500000"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="jk-tabular min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>
              </div>

              <fieldset>
                <legend className="mb-2 text-xs font-bold text-[var(--jk-ink)]">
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
                        className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] border px-3.5 py-2 text-xs font-semibold ${
                          checked
                            ? 'border-[var(--jk-sage-700)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)]'
                            : 'border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)]/75 text-[var(--jk-ink-body)] hover:bg-[var(--jk-cream-50)]'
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

              <fieldset>
                <legend className="mb-2 text-xs font-bold text-[var(--jk-ink)]">
                  Fasilitas yang wajib tersedia
                </legend>
                <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-cream-50)] p-2.5 sm:grid-cols-3 lg:grid-cols-4">
                  {availableFacilities.map((fac) => {
                    const checked = selectedFacilities.includes(fac.id);
                    return (
                      <label
                        key={fac.id}
                        className={`flex min-h-11 items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-xs ${
                          checked
                            ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-100)] font-bold text-[var(--jk-ink)]'
                            : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] font-medium text-[var(--jk-ink-body)] hover:bg-[var(--jk-cream-100)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleFacilityToggle(fac.id)}
                          className="h-4 w-4 shrink-0 rounded accent-[var(--jk-wood-500)]"
                        />
                        <span className="truncate">{fac.name}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-11 rounded-[10px] px-3 text-xs font-bold text-[var(--jk-ink-body)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
                >
                  Kosongkan Semua Filter
                </button>

                <button type="submit" className="jk-btn-primary text-xs sm:text-sm">
                  Terapkan &amp; Cari Kos
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
}
