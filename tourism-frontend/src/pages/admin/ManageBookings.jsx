import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api/adminApi';
import { bookingApi } from '../../api/bookingApi';
import { hotelApi } from '../../api/hotelApi';
import { transportApi } from '../../api/transportApi';
import { useLanguage } from '../../context/LanguageContext';
import AdminTabs from '../../components/AdminTabs';
import Loader from '../../components/Loader';
import { formatDate, formatMoney } from '../../utils/media';

export default function ManageBookings() {
  const { t, tStatus } = useLanguage();
  const [sectionTab, setSectionTab] = useState('tours');
  const [bookings, setBookings] = useState([]);
  const [hotelBookings, setHotelBookings] = useState([]);
  const [transportBookings, setTransportBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const loadBookings = async () => {
    setLoading(true);
    setError('');
    try {
      const [tourData, hotelData, transportData] = await Promise.all([
        adminApi.getAllBookings(),
        hotelApi.getAllBookings(),
        transportApi.getAllBookings(),
      ]);
      setBookings(tourData);
      setHotelBookings(hotelData);
      setTransportBookings(transportData);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  const handleHotelStatusChange = async (id, nextStatus) => {
    setError('');
    setNotice('');
    setBusyId(`h-${id}`);
    try {
      await hotelApi.updateBookingStatus(id, nextStatus);
      setNotice(`Hotel stay #${id} updated to '${nextStatus}'.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Hotel status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleTransportStatusChange = async (id, nextStatus) => {
    setError('');
    setNotice('');
    setBusyId(`t-${id}`);
    try {
      await transportApi.updateBookingStatus(id, nextStatus);
      setNotice(`Transfer #${id} updated to '${nextStatus}'.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Transfer status update failed');
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const summary = useMemo(() => {
    const pending = bookings.filter((b) => b.status === 'pending').length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
    const paidVolume = bookings
      .filter((b) => b.payment_status === 'paid')
      .reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    return { total: bookings.length, pending, confirmed, completed, cancelled, paidVolume };
  }, [bookings]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
      const matchesSearch =
        !term ||
        b.tourist_name.toLowerCase().includes(term) ||
        b.tourist_email.toLowerCase().includes(term) ||
        b.package_title.toLowerCase().includes(term) ||
        String(b.id) === term;
      return matchesStatus && matchesSearch;
    });
  }, [bookings, statusFilter, search]);

  const handleStatusChange = async (id, nextStatus) => {
    setError('');
    setNotice('');
    setBusyId(id);
    try {
      await adminApi.updateBookingStatus(id, nextStatus);
      setNotice(`Booking #${id} updated to '${nextStatus}'.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id) => {
    setError('');
    setNotice('');
    setBusyId(id);
    try {
      await bookingApi.cancel(id);
      setConfirmCancelId(null);
      setNotice(`Booking #${id} cancelled, seats restored, and paid payments refunded.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Cancel failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunMaintenance = async () => {
    setError('');
    setNotice('');
    setSyncing(true);
    try {
      const res = await adminApi.runLifecycleMaintenance();
      setNotice(
        `Lifecycle sync complete: ${res.expired_pending_count} expired hold(s) cancelled (${res.restored_seats} seats restored), ${res.completed_count} past tour(s) marked completed.`
      );
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Lifecycle sync failed');
    } finally {
      setSyncing(false);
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
          <h1 style={{ margin: '0 0 4px', color: 'var(--navy)' }}>
            {t('admin.manageBookingsTitle')}
          </h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{t('admin.manageBookingsSub')}</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <input
            type="search"
            className="form-control"
            style={{ width: 250 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.searchBookings')}
          />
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
            className="btn btn-navy btn-sm"
            disabled={syncing}
            onClick={handleRunMaintenance}
          >
            {syncing ? t('admin.syncing') : t('admin.lifecycleSync')}
          </button>
        </div>
      </div>

      <AdminTabs />

      <div className="grid grid-4" style={{ marginBottom: 22 }}>
        <div className="stat-card">
          <div className="stat-label">{t('admin.allBookings')}</div>
          <div className="stat-value">{summary.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tStatus('pending')}</div>
          <div className="stat-value" style={{ color: 'var(--warning)' }}>
            {summary.pending}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{tStatus('confirmed')}</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {summary.confirmed}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('admin.paidTotalEtb')}</div>
          <div className="stat-value" style={{ color: 'var(--teal)' }}>
            {formatMoney(summary.paidVolume)}
          </div>
        </div>
      </div>

      <div className="pill-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`pill-btn ${sectionTab === 'tours' ? 'active' : ''}`}
          onClick={() => setSectionTab('tours')}
        >
          {t('admin.tourBookingsTab', { count: bookings.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${sectionTab === 'hotels' ? 'active' : ''}`}
          onClick={() => setSectionTab('hotels')}
        >
          {t('admin.hotelBookingsTab', { count: hotelBookings.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${sectionTab === 'transport' ? 'active' : ''}`}
          onClick={() => setSectionTab('transport')}
        >
          {t('transport.adminTransfersTab', { count: transportBookings.length })}
        </button>
      </div>

      {sectionTab === 'tours' && (
      <>
      <div className="pill-row">
        {[
          { key: 'all', label: `${t('common.all')} (${summary.total})` },
          { key: 'pending', label: `${tStatus('pending')} (${summary.pending})` },
          { key: 'confirmed', label: `${tStatus('confirmed')} (${summary.confirmed})` },
          { key: 'completed', label: `${tStatus('completed')} (${summary.completed})` },
          { key: 'cancelled', label: `${tStatus('cancelled')} (${summary.cancelled})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`pill-btn ${statusFilter === tab.key ? 'active' : ''}`}
            onClick={() => setStatusFilter(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-body table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Tourist</th>
                <th>Tour &amp; Departure</th>
                <th>Guests</th>
                <th>Total (ETB)</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                    No bookings match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id}>
                    <td>#{b.id}</td>
                    <td>
                      <strong>{b.tourist_name}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {b.tourist_email}
                      </div>
                    </td>
                    <td>
                      <strong>{b.package_title}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {b.destination_name} &bull; {formatDate(b.start_date)}
                      </div>
                    </td>
                    <td>{b.guests}</td>
                    <td>
                      <strong>{formatMoney(b.total_price)}</strong>
                    </td>
                    <td>
                      {b.payment_status ? (
                        <div>
                          <span className={`badge badge-${b.payment_status}`}>
                            {b.payment_status}
                          </span>
                          <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 3 }}>
                            {b.payment_method} &bull; {b.transaction_ref}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>Unpaid</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge badge-${b.status}`}>{b.status}</span>
                      {b.status === 'pending' && b.hold_expires_at && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--warning)', marginTop: 4 }}>
                          Hold until {formatDate(b.hold_expires_at)}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <Link to={`/bookings/${b.id}/receipt`} className="btn btn-outline btn-sm">
                          {t('receipt.btnLabel')}
                        </Link>
                        {b.status === 'pending' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === b.id}
                            onClick={() => handleStatusChange(b.id, 'confirmed')}
                          >
                            Confirm
                          </button>
                        )}
                        {b.status === 'confirmed' && (
                          <button
                            type="button"
                            className="btn btn-navy btn-sm"
                            disabled={busyId === b.id}
                            onClick={() => handleStatusChange(b.id, 'completed')}
                          >
                            Complete
                          </button>
                        )}
                        {(b.status === 'pending' || b.status === 'confirmed') &&
                          (confirmCancelId === b.id ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={busyId === b.id}
                                onClick={() => handleCancel(b.id)}
                              >
                                Yes, Cancel
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setConfirmCancelId(null)}
                              >
                                Keep
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                              onClick={() => setConfirmCancelId(b.id)}
                            >
                              Cancel
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {sectionTab === 'hotels' && (
        <div className="card">
          <div className="card-body table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tourist</th>
                  <th>Hotel &amp; Dates</th>
                  <th>Rooms / Guests</th>
                  <th>Total (ETB)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {hotelBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                      No hotel stays recorded yet.
                    </td>
                  </tr>
                ) : (
                  hotelBookings.map((hb) => (
                    <tr key={hb.id}>
                      <td>#{hb.id}</td>
                      <td>
                        <strong>{hb.tourist_name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {hb.tourist_email}
                        </div>
                      </td>
                      <td>
                        <strong>{hb.hotel_name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {hb.destination_name} &bull; {formatDate(hb.check_in)} &rarr;{' '}
                          {formatDate(hb.check_out)}
                        </div>
                      </td>
                      <td>
                        {hb.rooms} room(s) / {hb.guests} guest(s)
                      </td>
                      <td>
                        <strong>{formatMoney(hb.total_price)}</strong>
                      </td>
                      <td>
                        <span className={`badge badge-${hb.status}`}>{tStatus(hb.status)}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {hb.status === 'pending' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === `h-${hb.id}`}
                              onClick={() => handleHotelStatusChange(hb.id, 'confirmed')}
                            >
                              {t('admin.confirmBtn')}
                            </button>
                          )}
                          {hb.status === 'confirmed' && (
                            <button
                              type="button"
                              className="btn btn-navy btn-sm"
                              disabled={busyId === `h-${hb.id}`}
                              onClick={() => handleHotelStatusChange(hb.id, 'completed')}
                            >
                              {t('admin.completeBtn')}
                            </button>
                          )}
                          {(hb.status === 'pending' || hb.status === 'confirmed') && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                              disabled={busyId === `h-${hb.id}`}
                              onClick={() => handleHotelStatusChange(hb.id, 'cancelled')}
                            >
                              {t('common.cancel')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sectionTab === 'transport' && (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tourist</th>
                  <th>Route &amp; Date</th>
                  <th>Passengers</th>
                  <th>Total (ETB)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transportBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 28 }}>
                      {t('transport.noTransfers')}
                    </td>
                  </tr>
                ) : (
                  transportBookings.map((tb) => (
                    <tr key={tb.id}>
                      <td>#{tb.id}</td>
                      <td>
                        <strong>{tb.tourist_name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {tb.tourist_email}
                        </div>
                      </td>
                      <td>
                        <strong>{tb.route_title}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {tb.origin} &rarr; {tb.dropoff} &bull; {formatDate(tb.travel_date)}
                        </div>
                        {tb.pickup_location && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--teal)' }}>
                            {tb.pickup_location}
                          </div>
                        )}
                      </td>
                      <td>
                        {tb.passengers} ({tb.vehicle_type})
                      </td>
                      <td>
                        <strong>{formatMoney(tb.total_price)}</strong>
                      </td>
                      <td>
                        <span className={`badge badge-${tb.status}`}>{tStatus(tb.status)}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {tb.status === 'pending' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === `t-${tb.id}`}
                              onClick={() => handleTransportStatusChange(tb.id, 'confirmed')}
                            >
                              {t('admin.confirmBtn')}
                            </button>
                          )}
                          {tb.status === 'confirmed' && (
                            <button
                              type="button"
                              className="btn btn-navy btn-sm"
                              disabled={busyId === `t-${tb.id}`}
                              onClick={() => handleTransportStatusChange(tb.id, 'completed')}
                            >
                              {t('admin.completeBtn')}
                            </button>
                          )}
                          {(tb.status === 'pending' || tb.status === 'confirmed') && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                              disabled={busyId === `t-${tb.id}`}
                              onClick={() => handleTransportStatusChange(tb.id, 'cancelled')}
                            >
                              {t('common.cancel')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
