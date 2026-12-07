import { BrowserRouter as Router, Link, Navigate, Outlet, Routes, Route, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import DashboardLayout from './components/layout/DashboardLayout';
import HomePage from './pages/home/HomePage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import ProfilePage from './pages/profile/ProfilePage';
import SearchResultsPage from './pages/kos/SearchResultsPage';
import KosDetailPage from './pages/kos/KosDetailPage';
import PemilikDashboard from './pages/dashboard/PemilikDashboard';
import PemilikRingkasan from './pages/dashboard/PemilikRingkasan';
import PencariRingkasan from './pages/dashboard/PencariRingkasan';
import AdminDashboard from './pages/admin/AdminDashboard';
import UsersTab from './pages/admin/UsersTab';
import KosTab from './pages/admin/KosTab';
import RoomsTab from './pages/admin/RoomsTab';
import ReviewsTab from './pages/admin/ReviewsTab';
import ComplaintsTab from './pages/admin/ComplaintsTab';
import ConversationsPage from './pages/chat/ConversationsPage';
import MyBookingsPage from './pages/booking/MyBookingsPage';
import MyInvoicesPage from './pages/invoice/MyInvoicesPage';
import ComplaintsPage from './pages/complaint/ComplaintsPage';
import ProtectedRoute from './components/common/ProtectedRoute';
import ChatbotWidget from './components/chatbot/ChatbotWidget';
import { AuthProvider } from './context/AuthContext';

function PublicLayout() {
  const location = useLocation();
  const isHeroOverlayRoute = location.pathname === '/';

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--jk-cream-50)] text-[var(--jk-ink)]">
      <a href="#main-content" className="jk-skip-link">
        Lewati ke konten utama
      </a>
      <Navbar />
      <main
        id="main-content"
        className={`flex flex-1 flex-col ${isHeroOverlayRoute ? '' : 'pt-[5.25rem]'}`}
      >
        <Outlet />
      </main>
      <Footer />
      <ChatbotWidget />
    </div>
  );
}

function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--jk-cream-50)] text-[var(--jk-ink)]">
      <a href="#main-content" className="jk-skip-link">
        Lewati ke formulir
      </a>
      <main id="main-content" className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--jk-cream-50)] text-[var(--jk-ink)]">
      <Navbar />
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-4 pb-16 pt-28 sm:px-6"
      >
        <section className="w-full max-w-lg rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-7 sm:p-10">
          <p className="jk-label text-[var(--jk-sage-700)]">Kode 404</p>
          <h1 className="jk-display mt-2 text-3xl font-semibold text-[var(--jk-ink)] sm:text-4xl">
            Halaman tidak ditemukan.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--jk-ink-body)]">
            Tautan yang Anda buka tidak tersedia atau sudah berpindah. Anda dapat kembali ke beranda atau langsung menelusuri daftar kos di Jambi.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/" className="jk-btn-primary text-sm">
              Kembali ke Beranda
            </Link>
            <Link to="/kos" className="jk-btn-outline text-sm">
              Cari Kos di Jambi
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <Router>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/kos" element={<SearchResultsPage />} />
              <Route path="/kos/:id" element={<KosDetailPage />} />
            </Route>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/conversations" element={<ConversationsPage />} />
                <Route path="/bookings" element={<MyBookingsPage />} />
                <Route path="/dashboard/search" element={<SearchResultsPage />} />
                <Route path="/invoices" element={<MyInvoicesPage />} />
                <Route element={<ProtectedRoute allowedRoles={['pencari']} />}>
                  <Route path="/dashboard/ringkasan-pencari" element={<PencariRingkasan />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['pencari', 'pemilik']} />}>
                  <Route path="/complaints" element={<ComplaintsPage />} />
                  <Route path="/complaints/admin" element={<Navigate to="/complaints?tujuan=admin" replace />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['pemilik', 'admin']} />}>
                  <Route path="/dashboard/ringkasan" element={<PemilikRingkasan />} />
                  <Route path="/dashboard" element={<PemilikDashboard />} />
                  <Route path="/my-kos" element={<PemilikDashboard />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/dashboard" element={<AdminDashboard />} />
                  <Route path="/admin/users" element={<UsersTab />} />
                  <Route path="/admin/kos" element={<KosTab />} />
                  <Route path="/admin/rooms" element={<RoomsTab />} />
                  <Route path="/admin/reviews" element={<ReviewsTab />} />
                  <Route path="/admin/complaints" element={<ComplaintsTab />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Router>
      </AuthProvider>
    </MotionConfig>
  );
}
