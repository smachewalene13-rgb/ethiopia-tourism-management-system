import { NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function AdminTabs() {
  const { t } = useLanguage();

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        marginBottom: 24,
        paddingBottom: 14,
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="pill-row" style={{ marginBottom: 0 }}>
        <NavLink
          to="/admin"
          end
          className={({ isActive }) => `pill-btn ${isActive ? 'active' : ''}`}
        >
          {t('admin.tabOverview')}
        </NavLink>
        <NavLink
          to="/admin/packages"
          className={({ isActive }) => `pill-btn ${isActive ? 'active' : ''}`}
        >
          {t('admin.tabCatalog')}
        </NavLink>
        <NavLink
          to="/admin/bookings"
          className={({ isActive }) => `pill-btn ${isActive ? 'active' : ''}`}
        >
          {t('admin.tabBookings')}
        </NavLink>
        <NavLink
          to="/admin/payments"
          className={({ isActive }) => `pill-btn ${isActive ? 'active' : ''}`}
        >
          {t('admin.tabPaymentsReviews')}
        </NavLink>
      </div>
    </div>
  );
}
