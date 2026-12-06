import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const scrollToSection = (sectionId) => {
    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="modern-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="travivu-brand" style={{ marginBottom: 12 }}>
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                style={{ color: '#38bdf8', flexShrink: 0 }}
              >
                <path
                  d="M21.5 2.5L2.5 10.2L9.8 13.3L12.9 20.6L21.5 2.5Z"
                  fill="currentColor"
                />
                <path d="M9.8 13.3L21.5 2.5" stroke="#ffffff" strokeWidth="1.6" />
              </svg>
              <span>Travivu</span>
            </Link>
            <p className="footer-text">{t('footer.tagline')}</p>
            <span className="footer-currency-pill">{t('footer.currencyBadge')}</span>
          </div>

          <div>
            <h4 className="footer-heading">{t('footer.explore')}</h4>
            <ul className="footer-list">
              <li>
                <Link to="/">{t('nav.home')}</Link>
              </li>
              <li>
                <Link to="/destinations">{t('nav.destinations')}</Link>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('tours')}>
                  {t('nav.tours')}
                </button>
              </li>
              <li>
                <Link to="/hotels">{t('nav.hotels')}</Link>
              </li>
              <li>
                <Link to="/transport">{t('nav.transport')}</Link>
              </li>
              <li>
                <Link to="/custom-trips">{t('nav.customTrips')}</Link>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('why-us')}>
                  {t('nav.whyUs')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">{t('footer.circuits')}</h4>
            <ul className="footer-list">
              <li>
                <Link to="/?q=Lalibela#tours">{t('footer.lalibelaChurches')}</Link>
              </li>
              <li>
                <Link to="/?q=Simien#tours">{t('footer.simienMountains')}</Link>
              </li>
              <li>
                <Link to="/?q=Danakil#tours">{t('footer.danakilDepression')}</Link>
              </li>
              <li>
                <Link to="/?q=Gondar#tours">{t('footer.gondarLakeTana')}</Link>
              </li>
              <li>
                <Link to="/?q=Bale#tours">{t('footer.baleMountains')}</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">{t('footer.accountSupport')}</h4>
            <ul className="footer-list">
              {user ? (
                <>
                  <li>
                    <Link to="/profile">{t('footer.myProfile')}</Link>
                  </li>
                  {user.role === 'tourist' && (
                    <li>
                      <Link to="/my-bookings">{t('nav.myBookings')}</Link>
                    </li>
                  )}
                  {user.role === 'guide' && (
                    <li>
                      <Link to="/guide">{t('nav.assignedTours')}</Link>
                    </li>
                  )}
                  {user.role === 'admin' && (
                    <li>
                      <Link to="/admin">{t('nav.dashboard')}</Link>
                    </li>
                  )}
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login">{t('nav.signIn')}</Link>
                  </li>
                  <li>
                    <Link to="/register">{t('footer.createAccount')}</Link>
                  </li>
                </>
              )}
              <li>Addis Ababa, Ethiopia</li>
              <li>
                <a href="mailto:smachewalene13@gmail.com">smachewalene13@gmail.com</a>
              </li>
              <li>
                <a href="tel:+251940039167">+251940039167</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            &copy; {new Date().getFullYear()} {t('footer.copyright')}
          </span>
          <span>{t('footer.poweredBy')}</span>
        </div>
      </div>
    </footer>
  );
}
