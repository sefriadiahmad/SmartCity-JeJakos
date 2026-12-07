import { useState, useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { FiCheck, FiLayers, FiX } from 'react-icons/fi';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';

export default function RoomsTab() {
  const selectId = useId();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [availFilter, setAvailFilter] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (availFilter !== '') params.append('is_available', availFilter);

        const res = await api.get(`/admin/rooms?${params.toString()}`);
        if (active) {
          setRooms(res.data?.data || []);
          setTotalPages(res.data?.totalPages || 1);
          setTotal(res.data?.total || 0);
        }
      } catch {
        // suppressed
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, availFilter]);

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <header>
          <p className="jk-label text-[var(--jk-sage-700)]">Audit admin</p>
          <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Daftar Kamar Lintas Kos
          </h1>
          <p className="mt-1 text-sm text-[var(--jk-muted)]">
            Pantau harga sewa, periode pembayaran, dan status ketersediaan seluruh unit kamar.
          </p>
        </header>

        {/* Filter Bar */}
        <div className="jk-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <label htmlFor={selectId} className="text-xs font-bold text-[var(--jk-ink)]">
              Status kamar:
            </label>
            <select
              id={selectId}
              value={availFilter}
              onChange={(e) => {
                setAvailFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)]"
            >
              <option value="">Semua Kamar</option>
              <option value="true">Tersedia (Siap Huni)</option>
              <option value="false">Terisi / Penuh</option>
            </select>
          </div>
          <span className="jk-tabular text-xs font-semibold text-[var(--jk-muted)]">
            Total: {total} unit kamar terdaftar
          </span>
        </div>

        {/* Table + Mobile Cards */}
        <div className="jk-card overflow-hidden">
          {loading ? (
            <div role="status" className="space-y-3 p-6">
              <span className="sr-only">Memuat daftar kamar...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-14 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div className="py-16 text-center">
              <FiLayers className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--jk-ink)]">Tidak ada kamar ditemukan</p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="jk-table-header">
                      <th className="px-4 py-3">Unit Kamar</th>
                      <th className="px-4 py-3">Properti Kos</th>
                      <th className="px-4 py-3">Harga Sewa</th>
                      <th className="px-4 py-3">Periode</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Deskripsi</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--jk-cream-300)]">
                    {rooms.map((r) => (
                      <tr key={r.id} className="hover:bg-[var(--jk-sage-50)]">
                        <td className="px-4 py-3 font-bold text-[var(--jk-ink)]">
                          {r.room_number || `Kamar #${r.id}`}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--jk-sage-700)]">
                          <Link
                            to={`/kos/${r.kos_id}`}
                            target="_blank"
                            className="underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
                          >
                            {r.kos_name}
                          </Link>
                        </td>
                        <td className="jk-tabular px-4 py-3 font-extrabold text-[var(--jk-wood-500)]">
                          {formatCurrency(r.price)}
                        </td>
                        <td className="px-4 py-3 capitalize text-[var(--jk-ink-body)]">
                          {r.pay_period}
                        </td>
                        <td className="px-4 py-3">
                          {r.is_available ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                              <FiCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Tersedia</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-muted)]">
                              <FiX className="h-3 w-3" aria-hidden="true" />
                              <span>Terisi</span>
                            </span>
                          )}
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-[var(--jk-muted)]">
                          {r.description || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/kos/${r.kos_id}`}
                            target="_blank"
                            className="inline-flex min-h-9 items-center rounded-[9px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                          >
                            Lihat Kos
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {rooms.map((r) => (
                  <div key={r.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[var(--jk-ink)]">
                          {r.room_number || `Kamar #${r.id}`}
                        </p>
                        <p className="text-xs font-semibold text-[var(--jk-sage-700)]">
                          {r.kos_name}
                        </p>
                      </div>
                      {r.is_available ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                          <FiCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Tersedia</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-muted)]">
                          <FiX className="h-3 w-3" aria-hidden="true" />
                          <span>Terisi</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                        {formatCurrency(r.price)} / {r.pay_period}
                      </span>
                      <Link
                        to={`/kos/${r.kos_id}`}
                        target="_blank"
                        className="font-bold text-[var(--jk-sage-700)] underline"
                      >
                        Lihat Kos
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--jk-cream-300)] px-4 py-3.5 text-xs">
              <span className="jk-tabular font-medium text-[var(--jk-muted)]">
                Halaman {page} dari {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="jk-btn-outline min-h-10 px-3 py-1.5 text-xs"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="jk-btn-outline min-h-10 px-3 py-1.5 text-xs"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
