import { Link, Navigate, useLocation, Outlet } from 'react-router-dom';
import { FiLock } from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Memeriksa sesi masuk"
        className="flex flex-1 items-center justify-center bg-[var(--jk-cream-50)] py-24"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--jk-sage-600)] border-t-transparent" />
        <span className="sr-only">Memeriksa sesi masuk...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    if (!roles.includes(user.role)) {
      return (
        <div className="flex flex-1 items-center justify-center bg-[var(--jk-cream-50)] px-4 py-16">
          <div className="w-full max-w-md rounded-[18px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-cream-100)] p-6 text-center shadow-[var(--jk-shadow-sm)]">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--jk-danger-fill)]/30 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]">
              <FiLock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">Akses Ditolak</h2>
            <p className="mt-2 text-sm text-[var(--jk-muted)]">
              Peran Anda (<span className="font-semibold text-[var(--jk-ink)]">{user.role}</span>)
              tidak memiliki izin untuk mengakses halaman ini.
            </p>
            <div className="mt-5">
              <Link to="/" className="jk-btn-primary inline-flex min-h-11 items-center px-5 text-xs font-bold">
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </div>
      );
    }
  }

  return children ? children : <Outlet />;
}
