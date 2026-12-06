import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { notificationsApi } from '../api/notificationsApi';

export default function Navbar() {
  const { user } = useAuth();
  const { lang, setLang, t, tStatus } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setUnreadCount(0);
      return;
    }
    notificationsApi
      .getMy({ limit: 1 })
      .then((res) => {
        if (!cancelled) setUnreadCount(res?.unread_count || 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, location.pathname]);

  const handleLogout = () => {
    setMenuOpen(false);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.replace('/');
  };

  const scrollToSection = (sectionId) => {
    setMenuOpen(false);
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
    <header className="travivu-navbar">
      <div className="container travivu-navbar-inner">
        <button
          type="button"
          className="nav-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation"
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        <div className={`travivu-nav-collapse ${menuOpen ? 'open' : ''}`}>
          <nav className="travivu-nav-links">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {t('nav.home')}
            </NavLink>
            <NavLink
              to="/destinations"
              className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {t('nav.destinations')}
            </NavLink>
            <button
              type="button"
              className="travivu-nav-link travivu-nav-btn"
              onClick={() => scrollToSection('tours')}
            >
              {t('nav.tours')}
            </button>
            <NavLink
              to="/hotels"
              className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {t('nav.hotels')}
            </NavLink>
            <NavLink
              to="/transport"
              className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {t('nav.transport')}
            </NavLink>
            <NavLink
              to="/custom-trips"
              className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {t('nav.customTrips')}
            </NavLink>
            <button
              type="button"
              className="travivu-nav-link travivu-nav-btn"
              onClick={() => scrollToSection('why-us')}
            >
              {t('nav.whyUs')}
            </button>

            {user?.role === 'tourist' && (
              <NavLink
                to="/my-bookings"
                className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.myBookings')}
              </NavLink>
            )}

            {user?.role === 'guide' && (
              <NavLink
                to="/guide"
                className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                {t('nav.assignedTours')}
              </NavLink>
            )}

            {user?.role === 'admin' && (
              <>
                <NavLink
                  to="/admin"
                  end
                  className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.dashboard')}
                </NavLink>
                <NavLink
                  to="/admin/packages"
                  className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.manageTours')}
                </NavLink>
                <NavLink
                  to="/admin/bookings"
                  className={({ isActive }) => `travivu-nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {t('nav.bookings')}
                </NavLink>
              </>
            )}
          </nav>

          <div className="travivu-nav-actions">
            {user ? (
              <>
                <Link
                  to="/notifications"
                  className="travivu-nav-link"
                  onClick={() => setMenuOpen(false)}
                  title={t('notifications.navTitle')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <span>&#128276;</span>
                  {unreadCount > 0 && <span className="badge badge-orange">{unreadCount}</span>}
                </Link>
                <Link
                  to="/profile"
                  className="travivu-user-chip"
                  onClick={() => setMenuOpen(false)}
                  title={t('footer.myProfile')}
                >
                  {user.full_name} <span className="badge badge-teal">{tStatus(user.role)}</span>
                </Link>
                <button type="button" onClick={handleLogout} className="btn btn-outline-light btn-sm">
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="travivu-nav-link" onClick={() => setMenuOpen(false)}>
                  {t('nav.signIn')}
                </Link>
                <Link to="/register" className="travivu-nav-link" onClick={() => setMenuOpen(false)}>
                  {t('nav.register')}
                </Link>
              </>
            )}

            <select
              aria-label={t('nav.language')}
              className="lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              <option value="en">English (EN)</option>
              <option value="am">አማርኛ (AM)</option>
            </select>

            <button
              type="button"
              onClick={() => scrollToSection('tours')}
              className="btn btn-orange"
            >
              {t('nav.exploreTours')}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
