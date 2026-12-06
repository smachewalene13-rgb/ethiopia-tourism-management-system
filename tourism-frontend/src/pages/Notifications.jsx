import { useEffect, useState } from 'react';
import { notificationsApi } from '../api/notificationsApi';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate } from '../utils/media';

export default function Notifications() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [channelFilter, setChannelFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadNotifications = async (channel = channelFilter) => {
    setLoading(true);
    setError('');
    try {
      const params = channel !== 'all' ? { channel } : {};
      const data = await notificationsApi.getMy(params);
      setItems(data.items || []);
      setUnreadCount(data.unread_count || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications(channelFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelFilter]);

  const handleMarkRead = async (id) => {
    setBusyId(id);
    setError('');
    try {
      await notificationsApi.markRead(id);
      await loadNotifications(channelFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update notification');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setBusyId('all');
    setError('');
    setNotice('');
    try {
      await notificationsApi.markAllRead();
      setNotice(t('notifications.markedAllRead'));
      await loadNotifications(channelFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark notifications read');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Loader text={t('common.loading')} />;

  return (
    <div className="container page">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
          marginBottom: 18,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('notifications.title')}</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            {t('notifications.subtitle', { count: unreadCount })}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busyId === 'all'}
            onClick={handleMarkAllRead}
          >
            {t('notifications.markAllRead')}
          </button>
        )}
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="pill-row" style={{ marginBottom: 18 }}>
        {[
          { key: 'all', label: t('notifications.allChannels') },
          { key: 'email', label: t('notifications.emailChannel') },
          { key: 'sms', label: t('notifications.smsChannel') },
        ].map((pill) => (
          <button
            key={pill.key}
            type="button"
            className={`pill-btn ${channelFilter === pill.key ? 'active' : ''}`}
            onClick={() => setChannelFilter(pill.key)}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('notifications.emptyTitle')}</h3>
            <p style={{ color: 'var(--muted)', marginBottom: 0 }}>{t('notifications.emptySub')}</p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map((n) => (
            <article
              key={n.id}
              className="card"
              style={{
                borderLeft: n.is_read ? '4px solid transparent' : '4px solid var(--teal)',
                background: n.is_read ? '#fff' : '#f0fdfa',
              }}
            >
              <div
                className="card-body"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: 14,
                }}
              >
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <span className="badge badge-teal">{n.channel.toUpperCase()}</span>
                    <span className="badge badge-pending">{n.category}</span>
                    <span className="badge badge-confirmed">{n.delivery_status}</span>
                    {!n.is_read && <span className="badge badge-orange">{t('notifications.unreadBadge')}</span>}
                  </div>

                  <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>
                    {n.subject}
                  </h3>
                  <p style={{ margin: '0 0 8px', color: '#334155', lineHeight: 1.55 }}>{n.message}</p>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {n.recipient && <span>{n.recipient} &bull; </span>}
                    <span>{formatDate(n.created_at)}</span>
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={busyId === n.id}
                    onClick={() => handleMarkRead(n.id)}
                  >
                    {t('notifications.markRead')}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
