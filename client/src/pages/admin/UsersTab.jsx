import { useState, useEffect, useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiCheck,
  FiX,
  FiSearch,
  FiUser,
  FiClock,
  FiAlertTriangle,
  FiCheckCircle,
} from 'react-icons/fi';
import api from '../../services/api';
import { getPhotoUrl } from '../../utils/imageUrl';
import { JK_MOTION } from '../../lib/gsap';
import AnimatedModal from '../../components/common/AnimatedModal';

const APPROVAL_TABS = [
  { id: '', label: 'Semua Status' },
  { id: 'false', label: 'Menunggu Persetujuan' },
  { id: 'true', label: 'Disetujui' },
];

function UserThumb({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-xs font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'U')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Pengguna'}
      width={36}
      height={36}
      onError={() => setFailedSrc(src)}
      className="h-9 w-9 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover"
    />
  );
}

export default function UsersTab() {
  const idPrefix = useId();
  const shouldReduceMotion = useReducedMotion();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [confirmTarget, setConfirmTarget] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (search.trim()) params.append('search', search.trim());
        const effectiveRoleFilter =
          roleFilter || (approvalFilter === 'false' ? 'pemilik' : '');
        if (effectiveRoleFilter) params.append('role', effectiveRoleFilter);
        if (approvalFilter !== '') params.append('is_approved', approvalFilter);

        const res = await api.get(`/admin/users?${params.toString()}`);
        if (active) {
          setUsers(res.data?.data || []);
          setTotalPages(res.data?.totalPages || 1);
          setTotal(res.data?.total || 0);
        }
      } catch (err) {
        if (active) {
          showFeedback('error', err.response?.data?.error || 'Gagal memuat daftar pengguna');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, search, roleFilter, approvalFilter, refreshKey]);

  const handleConfirmAction = async () => {
    if (!confirmTarget) return;
    const targetUser = confirmTarget;
    const nextApproved = !targetUser.is_approved;

    setActionLoadingId(targetUser.id);
    try {
      const res = await api.put(`/admin/users/${targetUser.id}/approve`, {
        is_approved: nextApproved,
      });
      showFeedback('success', res.data?.message || 'Status persetujuan pemilik berhasil diperbarui');
      setRefreshKey((k) => k + 1);
      setConfirmTarget(null);
    } catch (err) {
      showFeedback('error', err.response?.data?.error || 'Gagal mengubah status persetujuan');
    } finally {
      setActionLoadingId(null);
    }
  };

  const roleBadgeClass = (role) =>
    role === 'admin'
      ? 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]'
      : role === 'pemilik'
        ? 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
        : 'bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)]';

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <header>
          <p className="jk-label text-[var(--jk-sage-700)]">Moderasi admin</p>
          <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Kelola Pengguna &amp; Verifikasi Pemilik
          </h1>
          <p className="mt-1 text-sm text-[var(--jk-muted)]">
            Tinjau pengajuan akun pemilik kos baru dan pantau seluruh akun terdaftar di JeJakos.
          </p>
        </header>

        {feedback.message && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-2 rounded-[14px] border p-4 text-xs font-semibold sm:text-sm ${
              feedback.type === 'success'
                ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                : 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
            }`}
          >
            {feedback.type === 'success' ? (
              <FiCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <FiX className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="jk-card space-y-3 p-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div
              role="tablist"
              aria-label="Filter status persetujuan pemilik"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {APPROVAL_TABS.map((tab) => {
                const isActive = approvalFilter === tab.id;
                return (
                  <button
                    key={tab.id || 'all'}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setApprovalFilter(tab.id);
                      setPage(1);
                    }}
                    className={`relative min-h-10 shrink-0 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-[var(--jk-muted)] hover:bg-[var(--jk-cream-100)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-users-approval-tab"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className="absolute inset-0 rounded-[10px] bg-[var(--jk-sage-600)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-64">
                <label htmlFor={`${idPrefix}-search`} className="sr-only">
                  Cari nama, email, atau nomor HP
                </label>
                <FiSearch
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
                  aria-hidden="true"
                />
                <input
                  id={`${idPrefix}-search`}
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama, email, HP..."
                  className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                />
              </div>

              <div>
                <label htmlFor={`${idPrefix}-role`} className="sr-only">
                  Filter peran pengguna
                </label>
                <select
                  id={`${idPrefix}-role`}
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)] sm:w-auto"
                >
                  <option value="">Semua Peran</option>
                  <option value="pemilik">Pemilik Kos</option>
                  <option value="pencari">Pencari Kos</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {(search || roleFilter || approvalFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setRoleFilter('');
                    setApprovalFilter('');
                    setPage(1);
                  }}
                  className="min-h-10 px-2 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="jk-tabular px-1 text-xs font-semibold text-[var(--jk-muted)]">
          Menampilkan {users.length} dari {total} pengguna
        </p>

        {/* Data Area */}
        <div className="jk-card overflow-hidden">
          {loading ? (
            <div role="status" className="space-y-3 p-6">
              <span className="sr-only">Memuat daftar pengguna...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-14 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="py-16 text-center">
              <FiUser className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--jk-ink)]">Tidak ada pengguna ditemukan</p>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                Coba ubah filter atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table (>= md) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="jk-table-header">
                      <th className="px-4 py-3">Pengguna</th>
                      <th className="px-4 py-3">Peran</th>
                      <th className="px-4 py-3">Persetujuan Pemilik</th>
                      <th className="px-4 py-3">Kontak &amp; Email</th>
                      <th className="px-4 py-3">Terdaftar</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--jk-cream-300)]">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-[var(--jk-sage-50)]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <UserThumb
                              src={u.photo_url ? getPhotoUrl(u.photo_url) : null}
                              name={u.name || u.email}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[var(--jk-ink)]">
                                {u.name || 'Tanpa Nama'}
                              </p>
                              <p className="truncate text-[11px] text-[var(--jk-muted)]">
                                {u.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {u.role === 'pemilik' && !u.is_approved ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${roleBadgeClass('pencari')}`}
                              >
                                pencari
                              </span>
                              <span className="text-[11px] font-semibold text-[var(--jk-wood-500)]">
                                Calon Pemilik
                              </span>
                            </div>
                          ) : (
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${roleBadgeClass(u.role)}`}
                            >
                              {u.role}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {u.role === 'pemilik' ? (
                            u.is_approved ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                                <FiCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Disetujui</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                                <FiClock className="h-3 w-3" aria-hidden="true" />
                                <span>Menunggu</span>
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-[var(--jk-muted)]">Bukan Pemilik</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="jk-tabular font-medium text-[var(--jk-ink-body)]">
                            {u.phone || '-'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--jk-muted)]">
                            {u.is_verified ? 'Email terverifikasi' : 'Email belum verifikasi'}
                          </p>
                        </td>
                        <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                          {u.created_at
                            ? new Date(u.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          {u.role === 'pemilik' && (
                            <button
                              type="button"
                              disabled={actionLoadingId === u.id}
                              onClick={() => setConfirmTarget(u)}
                              className={`min-h-10 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                                u.is_approved
                                  ? 'border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)] hover:opacity-90'
                                  : 'bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)]'
                              }`}
                            >
                              {actionLoadingId === u.id
                                ? 'Memproses...'
                                : u.is_approved
                                  ? 'Batalkan'
                                  : 'Setujui Pemilik'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Vertical Cards (< md) */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {users.map((u) => (
                  <div key={u.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <UserThumb
                          src={u.photo_url ? getPhotoUrl(u.photo_url) : null}
                          name={u.name || u.email}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                            {u.name || 'Tanpa Nama'}
                          </p>
                          <p className="truncate text-xs text-[var(--jk-muted)]">{u.email}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${roleBadgeClass(
                            u.role === 'pemilik' && !u.is_approved ? 'pencari' : u.role
                          )}`}
                        >
                          {u.role === 'pemilik' && !u.is_approved ? 'pencari' : u.role}
                        </span>
                        {u.role === 'pemilik' && !u.is_approved && (
                          <span className="text-[10px] font-semibold text-[var(--jk-wood-500)]">
                            Calon Pemilik
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--jk-muted)]">
                      <span className="jk-tabular">{u.phone || 'Tanpa nomor HP'}</span>
                      {u.role === 'pemilik' &&
                        (u.is_approved ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                            <FiCheck className="h-3 w-3" aria-hidden="true" />
                            <span>Disetujui</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                            <FiClock className="h-3 w-3" aria-hidden="true" />
                            <span>Menunggu</span>
                          </span>
                        ))}
                    </div>

                    {u.role === 'pemilik' && (
                      <button
                        type="button"
                        disabled={actionLoadingId === u.id}
                        onClick={() => setConfirmTarget(u)}
                        className={`min-h-11 w-full rounded-[10px] px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
                          u.is_approved
                            ? 'border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                            : 'bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)]'
                        }`}
                      >
                        {actionLoadingId === u.id
                          ? 'Memproses...'
                          : u.is_approved
                            ? 'Batalkan Persetujuan'
                            : 'Setujui Pemilik'}
                      </button>
                    )}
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

      {/* Confirmation Modal */}
      <AnimatedModal
        isOpen={Boolean(confirmTarget)}
        onClose={() => {
          if (!actionLoadingId) setConfirmTarget(null);
        }}
        title={
          confirmTarget?.is_approved ? 'Batalkan Persetujuan Pemilik' : 'Setujui Akun Pemilik'
        }
        subtitle={confirmTarget?.name || confirmTarget?.email}
        maxWidthClass="max-w-md"
      >
        {confirmTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-sm leading-relaxed text-[var(--jk-ink-body)]">
              {confirmTarget.is_approved ? (
                <FiAlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jk-warn-text)]"
                  aria-hidden="true"
                />
              ) : (
                <FiCheckCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jk-success-text)]"
                  aria-hidden="true"
                />
              )}
              <p>
                {confirmTarget.is_approved ? (
                  <>
                    Yakin ingin membatalkan persetujuan akun{' '}
                    <strong className="font-bold text-[var(--jk-ink)]">
                      {confirmTarget.name || confirmTarget.email}
                    </strong>
                    ? Pemilik tidak dapat mempublikasikan kos baru sebelum disetujui ulang.
                  </>
                ) : (
                  <>
                    Yakin ingin menyetujui pengajuan pemilik{' '}
                    <strong className="font-bold text-[var(--jk-ink)]">
                      {confirmTarget.name || confirmTarget.email}
                    </strong>
                    ? Peran akun akan berubah dari Pencari menjadi Pemilik Kos dan dapat mulai
                    mengelola properti di JeJakos.
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--jk-cream-300)] pt-4">
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={() => setConfirmTarget(null)}
                className="jk-btn-outline text-xs sm:text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={handleConfirmAction}
                className={
                  confirmTarget.is_approved
                    ? 'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-warn-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm'
                    : 'jk-btn-primary text-xs sm:text-sm'
                }
              >
                {actionLoadingId === confirmTarget.id
                  ? 'Memproses...'
                  : confirmTarget.is_approved
                    ? 'Ya, Batalkan'
                    : 'Ya, Setujui Pemilik'}
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
