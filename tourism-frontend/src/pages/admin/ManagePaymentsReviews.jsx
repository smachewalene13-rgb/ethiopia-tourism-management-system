import { useEffect, useMemo, useState } from 'react';
import { adminApi } from '../../api/adminApi';
import { notificationsApi } from '../../api/notificationsApi';
import { useLanguage } from '../../context/LanguageContext';
import AdminTabs from '../../components/AdminTabs';
import Loader from '../../components/Loader';
import { formatDate, formatMoney } from '../../utils/media';

export default function ManagePaymentsReviews() {
  const { t, tStatus } = useLanguage();
  const [activeTab, setActiveTab] = useState('payments');
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notificationsLog, setNotificationsLog] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [alertForm, setAlertForm] = useState({
    user_id: '',
    subject: '',
    message: '',
    channels: ['email', 'sms'],
  });
  const [sendingAlert, setSendingAlert] = useState(false);

  const [payStatusFilter, setPayStatusFilter] = useState('all');
  const [payMethodFilter, setPayMethodFilter] = useState('all');
  const [paySearch, setPaySearch] = useState('');

  const [ratingFilter, setRatingFilter] = useState('all');
  const [reviewSearch, setReviewSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [payData, revData, notifData, userList] = await Promise.all([
        adminApi.getAllPayments(),
        adminApi.getAllReviews(),
        notificationsApi.getAllAdmin({ limit: 100 }),
        adminApi.getUsers(),
      ]);
      setPayments(payData);
      setReviews(revData);
      setNotificationsLog(notifData);
      setUsers(userList);
      setAlertForm((f) => (f.user_id ? f : { ...f, user_id: userList[0]?.id || '' }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load payments and reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const paidTotal = payments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const refundedTotal = payments
      .filter((p) => p.status === 'refunded')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const avgRating = reviews.length
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : '0.0';
    return {
      paidTotal,
      refundedTotal,
      txCount: payments.length,
      reviewCount: reviews.length,
      avgRating,
    };
  }, [payments, reviews]);

  const filteredPayments = useMemo(() => {
    const term = paySearch.trim().toLowerCase();
    return payments.filter((p) => {
      const matchesStatus = payStatusFilter === 'all' || p.status === payStatusFilter;
      const matchesMethod = payMethodFilter === 'all' || p.method === payMethodFilter;
      const matchesSearch =
        !term ||
        (p.tourist_name || '').toLowerCase().includes(term) ||
        (p.tourist_email || '').toLowerCase().includes(term) ||
        (p.package_title || '').toLowerCase().includes(term) ||
        (p.transaction_ref || '').toLowerCase().includes(term);
      return matchesStatus && matchesMethod && matchesSearch;
    });
  }, [payments, payStatusFilter, payMethodFilter, paySearch]);

  const filteredReviews = useMemo(() => {
    const term = reviewSearch.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchesRating =
        ratingFilter === 'all' ||
        (ratingFilter === '5' && r.rating === 5) ||
        (ratingFilter === '4' && r.rating === 4) ||
        (ratingFilter === 'low' && r.rating <= 3);
      const matchesSearch =
        !term ||
        (r.reviewer_name || '').toLowerCase().includes(term) ||
        (r.package_title || '').toLowerCase().includes(term) ||
        (r.comment || '').toLowerCase().includes(term);
      return matchesRating && matchesSearch;
    });
  }, [reviews, ratingFilter, reviewSearch]);

  const handleDeleteReview = async (id) => {
    setError('');
    setNotice('');
    setBusyId(id);
    try {
      await adminApi.deleteReview(id);
      setConfirmDeleteId(null);
      setNotice(`Review #${id} has been removed.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete review');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendAlert = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSendingAlert(true);
    try {
      await notificationsApi.sendAdminAlert({
        user_id: Number(alertForm.user_id),
        subject: alertForm.subject,
        message: alertForm.message,
        channels: alertForm.channels,
      });
      setNotice('Notification dispatched cleanly.');
      setAlertForm((f) => ({ ...f, subject: '', message: '' }));
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send notification');
    } finally {
      setSendingAlert(false);
    }
  };

  if (loading) return <Loader text={t('common.loading')} />;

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
          <h1 style={{ margin: '0 0 4px', color: 'var(--navy)' }}>{t('admin.paymentsTitle')}</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{t('admin.paymentsSub')}</p>
        </div>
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
      </div>

      <AdminTabs />

      {/* KPI Strip */}
      <div className="grid grid-4" style={{ marginBottom: 22 }}>
        <div className="stat-card">
          <div className="stat-label">{t('admin.collectedPaid')}</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {formatMoney(stats.paidTotal)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.refundedTotal')}</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>
            {formatMoney(stats.refundedTotal)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.totalTx')}</div>
          <div className="stat-value">{stats.txCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.reviewsAvg')}</div>
          <div className="stat-value" style={{ color: 'var(--teal)' }}>
            {stats.reviewCount} ({stats.avgRating}★)
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="pill-row">
        <button
          type="button"
          className={`pill-btn ${activeTab === 'payments' ? 'active' : ''}`}
          onClick={() => setActiveTab('payments')}
        >
          {t('admin.paymentsLedgerTab', { count: payments.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          {t('admin.reviewModTab', { count: reviews.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'notifications' ? 'active' : ''}`}
          onClick={() => setActiveTab('notifications')}
        >
          {t('notifications.adminTab', { count: notificationsLog.length })}
        </button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {/* TAB 1: PAYMENTS LEDGER */}
      {activeTab === 'payments' && (
        <section className="card">
          <div className="card-body">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <select
                  className="form-control"
                  style={{ width: 'auto' }}
                  value={payStatusFilter}
                  onChange={(e) => setPayStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>

                <select
                  className="form-control"
                  style={{ width: 'auto' }}
                  value={payMethodFilter}
                  onChange={(e) => setPayMethodFilter(e.target.value)}
                >
                  <option value="all">All Methods</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="mobile_money">Mobile Money</option>
                </select>
              </div>

              <input
                type="search"
                className="form-control"
                style={{ maxWidth: 300 }}
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Search ref, tourist, or tour..."
              />
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Pay #</th>
                    <th>Transaction Ref</th>
                    <th>Tourist</th>
                    <th>Tour Package</th>
                    <th>Booking</th>
                    <th>Method</th>
                    <th>Amount (ETB)</th>
                    <th>Status</th>
                    <th>Paid At</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                        No payment records match those filters.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => (
                      <tr key={p.id}>
                        <td>#{p.id}</td>
                        <td>
                          <code>{p.transaction_ref || '—'}</code>
                        </td>
                        <td>
                          <strong>{p.tourist_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                            {p.tourist_email}
                          </div>
                        </td>
                        <td>{p.package_title}</td>
                        <td>
                          #{p.booking_id}{' '}
                          <span className={`badge badge-${p.booking_status}`}>
                            {p.booking_status}
                          </span>
                        </td>
                        <td style={{ textTransform: 'capitalize' }}>
                          {String(p.method || '').replace('_', ' ')}
                        </td>
                        <td>
                          <strong>{formatMoney(p.amount)}</strong>
                        </td>
                        <td>
                          <span className={`badge badge-${p.status}`}>{p.status}</span>
                        </td>
                        <td>{p.paid_at ? formatDate(p.paid_at) : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: REVIEW MODERATION */}
      {activeTab === 'reviews' && (
        <section className="card">
          <div className="card-body">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div className="pill-row" style={{ marginBottom: 0 }}>
                {[
                  { key: 'all', label: 'All Ratings' },
                  { key: '5', label: '5 Stars' },
                  { key: '4', label: '4 Stars' },
                  { key: 'low', label: '1 - 3 Stars' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`pill-btn ${ratingFilter === opt.key ? 'active' : ''}`}
                    onClick={() => setRatingFilter(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                className="form-control"
                style={{ maxWidth: 280 }}
                value={reviewSearch}
                onChange={(e) => setReviewSearch(e.target.value)}
                placeholder="Search reviewer, tour, or comment..."
              />
            </div>

            {filteredReviews.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                No reviews match this filter.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Reviewer</th>
                      <th>Tour Package</th>
                      <th>Rating</th>
                      <th>Comment</th>
                      <th>Date</th>
                      <th>Moderation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReviews.map((r) => (
                      <tr key={r.id}>
                        <td>#{r.id}</td>
                        <td>
                          <strong>{r.reviewer_name}</strong>
                        </td>
                        <td>{r.package_title}</td>
                        <td>
                          <span className="star-rating">
                            {'★'.repeat(r.rating)}
                            {'☆'.repeat(5 - r.rating)}
                          </span>
                        </td>
                        <td style={{ maxWidth: 340 }}>{r.comment || '—'}</td>
                        <td>{formatDate(r.created_at)}</td>
                        <td>
                          {confirmDeleteId === r.id ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={busyId === r.id}
                                onClick={() => handleDeleteReview(r.id)}
                              >
                                {busyId === r.id ? 'Removing...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                              onClick={() => setConfirmDeleteId(r.id)}
                            >
                              Delete
                            </button>
                          )}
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

      {/* TAB 3: NOTIFICATIONS AUDIT & DIRECT SEND */}
      {activeTab === 'notifications' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <form className="card" onSubmit={handleSendAlert}>
            <div className="card-body">
              <h3 style={{ margin: '0 0 14px', color: 'var(--navy)' }}>
                {t('notifications.adminSendTitle')}
              </h3>

              <div className="filter-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="notif-user">
                    {t('notifications.recipientLabel')}
                  </label>
                  <select
                    id="notif-user"
                    className="form-control"
                    value={alertForm.user_id}
                    onChange={(e) => setAlertForm((f) => ({ ...f, user_id: e.target.value }))}
                    required
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="notif-subj">
                    {t('notifications.subjectLabel')}
                  </label>
                  <input
                    id="notif-subj"
                    className="form-control"
                    value={alertForm.subject}
                    onChange={(e) => setAlertForm((f) => ({ ...f, subject: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="notif-msg">
                  {t('notifications.messageLabel')}
                </label>
                <textarea
                  id="notif-msg"
                  rows={2}
                  className="form-control"
                  value={alertForm.message}
                  onChange={(e) => setAlertForm((f) => ({ ...f, message: e.target.value }))}
                  required
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', gap: 16 }}>
                  {['email', 'sms'].map((ch) => (
                    <label key={ch} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={alertForm.channels.includes(ch)}
                        onChange={(e) => {
                          setAlertForm((f) => ({
                            ...f,
                            channels: e.target.checked
                              ? [...f.channels, ch]
                              : f.channels.filter((item) => item !== ch),
                          }));
                        }}
                      />
                      {ch.toUpperCase()}
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={sendingAlert || alertForm.channels.length === 0}
                >
                  {sendingAlert ? t('notifications.sendingBtn') : t('notifications.sendBtn')}
                </button>
              </div>
            </div>
          </form>

          <section className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>User</th>
                    <th>Channel</th>
                    <th>Recipient</th>
                    <th>Category</th>
                    <th>Subject</th>
                    <th>Delivery</th>
                    <th>Sent At</th>
                  </tr>
                </thead>
                <tbody>
                  {notificationsLog.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                        {t('notifications.emptyTitle')}
                      </td>
                    </tr>
                  ) : (
                    notificationsLog.map((n) => (
                      <tr key={n.id}>
                        <td>#{n.id}</td>
                        <td>
                          <strong>{n.user_name}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                            {n.user_email}
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-teal">{n.channel.toUpperCase()}</span>
                        </td>
                        <td>{n.recipient || '—'}</td>
                        <td>{n.category}</td>
                        <td style={{ maxWidth: 320 }}>
                          <strong>{n.subject}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{n.message}</div>
                        </td>
                        <td>
                          <span className="badge badge-confirmed">{n.delivery_status}</span>
                        </td>
                        <td>{formatDate(n.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
