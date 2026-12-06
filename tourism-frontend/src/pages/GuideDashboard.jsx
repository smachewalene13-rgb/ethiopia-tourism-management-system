import { useEffect, useState } from 'react';
import { adminApi } from '../api/adminApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate } from '../utils/media';

export default function GuideDashboard() {
  const { user } = useAuth();
  const { t, tStatus } = useLanguage();
  const [schedules, setSchedules] = useState([]);
  const [selectedRoster, setSelectedRoster] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    adminApi
      .getAssignedSchedules()
      .then((data) => setSchedules(data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load assigned schedules'))
      .finally(() => setLoading(false));
  }, []);

  const handleViewGuests = async (scheduleId) => {
    if (selectedRoster?.schedule?.id === scheduleId) {
      setSelectedRoster(null);
      return;
    }
    setRosterLoading(true);
    setError('');
    try {
      const data = await adminApi.getScheduleGuests(scheduleId);
      setSelectedRoster(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load guest list');
    } finally {
      setRosterLoading(false);
    }
  };

  if (loading) return <Loader text={t('guide.loading')} />;

  return (
    <div className="container page">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('guide.title')}</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>
          {t('guide.welcome')} <strong>{user?.full_name}</strong>
          {user?.guide_languages ? ` • ${t('guide.languages')} ${user.guide_languages}` : ''}
        </p>
        {user?.guide_bio && (
          <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: '0.9rem' }}>
            {user.guide_bio}
          </p>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {schedules.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 40, color: 'var(--muted)' }}>
            {t('guide.noSchedules')}
          </div>
        </div>
      ) : (
        <div className="grid grid-2">
          {schedules.map((s) => (
            <article key={s.id} className="card">
              <div className="card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <span className="badge badge-teal">
                      {s.destination_name}, {s.destination_country}
                    </span>
                    <h3 style={{ margin: '8px 0 4px', color: 'var(--navy)' }}>{s.package_title}</h3>
                  </div>
                  <span className="badge badge-confirmed">
                    {t('guide.booked', { count: s.booked_guests })}
                  </span>
                </div>

                <div className="meta-row">
                  <span>
                    {formatDate(s.start_date)} &rarr; {formatDate(s.end_date)}
                  </span>
                  <span>
                    &bull; {s.duration_days} {t('common.days')}
                  </span>
                  <span>&bull; {t('guide.seatsOpen', { count: s.available_seats })}</span>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleViewGuests(s.id)}
                >
                  {selectedRoster?.schedule?.id === s.id
                    ? t('guide.hideRoster')
                    : t('guide.viewRoster')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {rosterLoading && <Loader text={t('guide.loadingRoster')} />}

      {selectedRoster && !rosterLoading && (
        <section className="card" style={{ marginTop: 28 }}>
          <div className="card-body">
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>
              {t('guide.rosterTitle', {
                title: selectedRoster.schedule.package_title,
                date: formatDate(selectedRoster.schedule.start_date),
              })}
            </h3>

            {selectedRoster.guests.length === 0 ? (
              <p style={{ color: 'var(--muted)', marginBottom: 0 }}>{t('guide.noGuests')}</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('guide.bookingNum')}</th>
                      <th>{t('guide.guestName')}</th>
                      <th>{t('auth.email')}</th>
                      <th>{t('guide.phone')}</th>
                      <th>{t('guide.partySize')}</th>
                      <th>{t('common.status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRoster.guests.map((g) => (
                      <tr key={g.booking_id}>
                        <td>#{g.booking_id}</td>
                        <td>
                          <strong>{g.full_name}</strong>
                        </td>
                        <td>{g.email}</td>
                        <td>{g.phone || '—'}</td>
                        <td>{g.guests}</td>
                        <td>
                          <span className={`badge badge-${g.status}`}>{tStatus(g.status)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
