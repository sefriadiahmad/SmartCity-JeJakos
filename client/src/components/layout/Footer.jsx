import { Link } from 'react-router-dom';

const CURRENT_YEAR = new Date().getFullYear();

const quickLinks = [
  { label: 'Beranda', to: '/' },
  { label: 'Cari Kos', to: '/kos' },
  { label: 'Untuk Pemilik Kos', to: '/register?role=pemilik' },
  { label: 'Masuk', to: '/login' },
  { label: 'Daftar Akun', to: '/register' },
];

export default function Footer() {
  return (
    <footer className="mt-auto overflow-hidden border-t border-[#354929] bg-[var(--jk-sage-900)] text-[var(--jk-sage-200)]">
      <div className="mx-auto max-w-[1200px] px-4 pb-10 pt-12 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid gap-10 md:grid-cols-[1.3fr_0.9fr_1fr] md:gap-12">
          <div>
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-3 rounded-[10px] text-[var(--jk-cream-50)] focus-visible:outline-[var(--jk-cream-50)]"
            >
              <img
                src="/logo_jejakos.png"
                alt=""
                width={42}
                height={42}
                className="h-10 w-10 rounded-[10px] object-contain"
              />
              <span className="jk-display text-2xl font-semibold">JeJakos</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--jk-sage-200)]">
              Platform pencarian dan pengelolaan hunian sewa untuk membantu mahasiswa serta pekerja di Provinsi Jambi memilih tempat tinggal secara lebih terukur.
            </p>
            <p className="mt-4 text-sm font-semibold text-[var(--jk-wood-200)]">
              Temukan hunian, mulai jejak baru di Jambi.
            </p>
          </div>

          <nav aria-label="Tautan cepat">
            <h2 className="text-sm font-bold text-[var(--jk-cream-50)]">Navigasi</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-3 md:grid-cols-1">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex min-h-10 items-center rounded-[8px] px-1 text-sm text-[var(--jk-sage-200)] underline-offset-4 hover:text-[var(--jk-cream-50)] hover:underline focus-visible:outline-[var(--jk-cream-50)]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-sm font-bold text-[var(--jk-cream-50)]">Akses Akun</h2>
            <p className="mt-4 text-sm font-medium text-[var(--jk-cream-50)]">Provinsi Jambi, Indonesia</p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--jk-sage-200)]">
              Masuk untuk mengirim pesan langsung ke pemilik kos, memantau status pesanan, dan membayar tagihan bulanan.
            </p>
            <Link
              to="/login"
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[var(--jk-wood-500)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--jk-wood-600)] focus-visible:outline-[var(--jk-cream-50)]"
            >
              Masuk ke Akun
            </Link>
          </div>
        </div>

        <div className="mt-12 border-t border-[#354929] pt-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <p className="text-xs text-[var(--jk-sage-200)]">
            &copy; {CURRENT_YEAR} JeJakos. Seluruh hak cipta dilindungi.
          </p>
          <p className="mt-2 text-xs text-[var(--jk-sage-200)] sm:mt-0">
            Platform web pencarian hunian sewa kos oleh{' '}
            <a
              href="https://www.sefriadiahmad.site/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--jk-wood-200)] underline-offset-4 hover:underline focus-visible:outline-[var(--jk-cream-50)]"
            >
              sefriadiahmad.site
            </a>
          </p>
        </div>

        <p
          aria-hidden="true"
          className="jk-display pointer-events-none -mb-6 mt-10 select-none text-center whitespace-nowrap text-[clamp(4.25rem,17vw,13rem)] font-semibold leading-[0.74] tracking-[-0.04em] text-[#283B22]"
        >
          JeJakos
        </p>
      </div>
    </footer>
  );
}
