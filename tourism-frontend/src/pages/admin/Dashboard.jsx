import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api/adminApi';
import { useLanguage } from '../../context/LanguageContext';
import AdminTabs from '../../components/AdminTabs';
import Loader from '../../components/Loader';
import { formatDate, formatMoney } from '../../utils/media';

export default function Dashboard() {
  const { t, tStatus } = useLanguage();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editingUserId, setEditingUserId] = useState(null);
  const [roleForm, setRoleForm] = useState({ role: 'tourist', languages: '', bio: '' });
  const [savingRole, setSavingRole] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, usersData] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers(),
      ]);
      setStats(statsData);
      setUsers(usersData);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openRoleEditor = (u) => {
    setEditingUserId(u.id);
    setRoleForm({
      role: u.role,
      languages: u.languages || '',
      bio: u.bio || '',
    });
  };

  const handleSaveRole = async (e, userId) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSavingRole(true);
    try {
      await adminApi.updateUserRole(userId, roleForm);
      setEditingUserId(null);
      setNotice('User role updated successfully.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user role');
    } finally {
      setSavingRole(false);
    }
  };

  if (loading) return <Loader text={t('common.loading')} />;

  const totals = stats?.totals || {};
  const recentBookings = stats?.recent_bookings || [];
  const monthlyRevenue = stats?.monthly_revenue || [];
  const topPackages = stats?.top_packages || [];
  const revenueByMethod = stats?.revenue_by_method || [];

  const maxMonthlyRev = Math.max(1, ...monthlyRevenue.map((m) => Number(m.revenue || 0)));
  const maxTopPkgRev = Math.max(1, ...topPackages.map((p) => Number(p.revenue || 0)));
  const combinedRevenue =
    Number(totals.revenue || 0) +
    Number(totals.hotel_revenue || 0) +
    Number(totals.transport_revenue || 0);

  return (
    <div className="container page">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 4px', color: 'var(--navy)' }}>{t('admin.dashboardTitle')}</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{t('admin.dashboardSub')}</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() =>
              adminApi
                .downloadCsv('/admin/export/bookings.csv', 'ethiopia-tours-bookings.csv')
                .catch((err) => setError(err.response?.data?.message || 'CSV export failed'))
            }
          >
            {t('analytics.exportBookingsCsv')}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() =>
              adminApi
                .downloadCsv('/admin/export/payments.csv', 'ethiopia-tours-payments.csv')
                .catch((err) => setError(err.response?.data?.message || 'CSV export failed'))
            }
          >
            {t('analytics.exportPaymentsCsv')}
          </button>
          <Link to="/admin/packages" className="btn btn-primary btn-sm">
            {t('admin.manageCatalogBtn')}
          </Link>
        </div>
      </div>

      <AdminTabs />

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid grid-3" style={{ marginBottom: 28 }}>
        <div className="stat-card">
          <div className="stat-label">{t('admin.paidRevenue')}</div>
          <div className="stat-value" style={{ color: 'var(--teal)' }}>
            {formatMoney(totals.revenue)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.confirmedBookings')}</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {totals.confirmed_bookings ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.pendingPayment')}</div>
          <div className="stat-value" style={{ color: 'var(--warning)' }}>
            {totals.pending_bookings ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.completedTours')}</div>
          <div className="stat-value" style={{ color: 'var(--info)' }}>
            {totals.completed_bookings ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.destAndPackages')}</div>
          <div className="stat-value">
            {totals.destinations ?? 0} / {totals.active_packages ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.touristsAndGuides')}</div>
          <div className="stat-value">
            {totals.tourists ?? 0} / {totals.guides ?? 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('analytics.hotelRevenueCard')}</div>
          <div className="stat-value" style={{ color: 'var(--teal)' }}>
            {formatMoney(totals.hotel_revenue)}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
            {totals.hotel_bookings_count ?? 0} {t('common.status')}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('analytics.transportRevenueCard')}</div>
          <div className="stat-value" style={{ color: 'var(--navy)' }}>
            {formatMoney(totals.transport_revenue)}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
            {totals.transport_bookings_count ?? 0} {t('common.status')}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('analytics.combinedRevenueCard')}</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {formatMoney(combinedRevenue)}
          </div>
        </div>
      </div>

      {/* Interactive SVG Analytics Charts */}
      <div className="grid grid-2" style={{ gap: 20, marginBottom: 28 }}>
        <section className="card">
          <div className="card-body">
            <h3 style={{ margin: '0 0 14px', color: 'var(--navy)' }}>
              {t('analytics.monthlyRevenueTitle')}
            </h3>
            {monthlyRevenue.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>{t('analytics.noRevenueYet')}</p>
            ) : (
              <svg
                viewBox="0 0 540 220"
                style={{ width: '100%', height: 'auto', display: 'block' }}
                role="img"
                aria-label={t('analytics.monthlyRevenueTitle')}
              >
                {monthlyRevenue.map((m, idx) => {
                  const slotWidth = 540 / monthlyRevenue.length;
                  const barWidth = Math.min(44, slotWidth * 0.55);
                  const x = idx * slotWidth + (slotWidth - barWidth) / 2;
                  const ratio = Number(m.revenue || 0) / maxMonthlyRev;
                  const barHeight = Math.max(6, Math.round(ratio * 130));
                  const y = 165 - barHeight;
                  return (
                    <g key={m.month}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barHeight}
                        rx="6"
                        fill={idx === monthlyRevenue.length - 1 ? '#e67e22' : '#0d5c63'}
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#0b2239"
                      >
                        {Math.round(Number(m.revenue || 0)).toLocaleString()}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="186"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill="#334155"
                      >
                        {m.label}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="204"
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                      >
                        {t('analytics.bookingsCountTag', { count: m.bookings_count })}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 style={{ margin: '0 0 14px', color: 'var(--navy)' }}>
              {t('analytics.topPackagesTitle')}
            </h3>
            <div style={{ display: 'grid', gap: 12 }}>
              {topPackages.map((pkg) => {
                const pct = Math.max(4, Math.round((Number(pkg.revenue || 0) / maxTopPkgRev) * 100));
                return (
                  <div key={pkg.id}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.86rem',
                        marginBottom: 4,
                      }}
                    >
                      <strong style={{ color: 'var(--navy)' }}>{pkg.title}</strong>
                      <span style={{ color: 'var(--teal)', fontWeight: 700 }}>
                        {formatMoney(pkg.revenue)} ({pkg.bookings_count})
                      </span>
                    </div>
                    <div
                      style={{
                        height: 8,
                        borderRadius: 999,
                        background: '#e2e8f0',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #0d5c63, #14919b)',
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {revenueByMethod.length > 0 && (
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
                  {t('analytics.paymentMethodsLabel')}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {revenueByMethod.map((pm) => (
                    <span key={pm.method} className="badge badge-teal">
                      {pm.method}: {formatMoney(pm.total)} ({pm.count})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="card" style={{ marginBottom: 28 }}>
        <div className="card-body">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
            }}
          >
            <h3 style={{ margin: 0, color: 'var(--navy)' }}>{t('admin.recentBookings')}</h3>
            <Link to="/admin/bookings" style={{ color: 'var(--teal)', fontWeight: 600, fontSize: '0.9rem' }}>
              {t('admin.viewAllBookings')}
            </Link>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{tStatus('tourist')}</th>
                  <th>{t('nav.tours')}</th>
                  <th>{t('myBookings.departure')}</th>
                  <th>{t('common.guests')}</th>
                  <th>ETB</th>
                  <th>{t('common.status')}</th>
                </tr>
              </thead>
              <tbody>
                {recentBookings.map((b) => (
                  <tr key={b.id}>
                    <td>#{b.id}</td>
                    <td>
                      <strong>{b.tourist_name}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {b.tourist_email}
                      </div>
                    </td>
                    <td>{b.package_title}</td>
                    <td>{formatDate(b.start_date)}</td>
                    <td>{b.guests}</td>
                    <td>
                      <strong>{formatMoney(b.total_price)}</strong>
                    </td>
                    <td>
                      <span className={`badge badge-${b.status}`}>{tStatus(b.status)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-body">
          <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('admin.usersAndGuides')}</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('auth.fullName')}</th>
                  <th>{t('auth.email')}</th>
                  <th>{t('common.status')}</th>
                  <th>{t('profile.spokenLanguages')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.full_name}</strong>
                    </td>
                    <td>
                      <div>{u.email}</div>
                      {u.phone && <small style={{ color: 'var(--muted)' }}>{u.phone}</small>}
                    </td>
                    <td>
                      <span className="badge badge-teal">{tStatus(u.role)}</span>
                    </td>
                    <td>{u.languages || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() =>
                          editingUserId === u.id ? setEditingUserId(null) : openRoleEditor(u)
                        }
                      >
                        {editingUserId === u.id ? t('common.close') : t('admin.changeRole')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editingUserId && (
            <form
              onSubmit={(e) => handleSaveRole(e, editingUserId)}
              className="inline-panel"
              style={{ marginTop: 16 }}
            >
              <strong style={{ display: 'block', marginBottom: 12, color: 'var(--navy)' }}>
                #{editingUserId}
              </strong>
              <div className="grid grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="role-select">
                    Role
                  </label>
                  <select
                    id="role-select"
                    className="form-control"
                    value={roleForm.role}
                    onChange={(e) => setRoleForm((p) => ({ ...p, role: e.target.value }))}
                  >
                    <option value="tourist">{tStatus('tourist')}</option>
                    <option value="guide">{tStatus('guide')}</option>
                    <option value="admin">{tStatus('admin')}</option>
                  </select>
                </div>

                {roleForm.role === 'guide' && (
                  <>
                    <div className="form-group">
                      <label className="form-label" htmlFor="guide-langs">
                        {t('profile.spokenLanguages')}
                      </label>
                      <input
                        id="guide-langs"
                        className="form-control"
                        value={roleForm.languages}
                        onChange={(e) => setRoleForm((p) => ({ ...p, languages: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="guide-bio">
                        {t('profile.guideBio')}
                      </label>
                      <input
                        id="guide-bio"
                        className="form-control"
                        value={roleForm.bio}
                        onChange={(e) => setRoleForm((p) => ({ ...p, bio: e.target.value }))}
                      />
                    </div>
                  </>
                )}
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingRole}>
                  {savingRole ? t('profile.saving') : t('admin.saveRole')}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setEditingUserId(null)}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
