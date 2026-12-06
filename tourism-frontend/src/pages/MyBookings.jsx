import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { bookingApi } from '../api/bookingApi';
import { hotelApi } from '../api/hotelApi';
import { transportApi } from '../api/transportApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate, formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

export default function MyBookings() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { t, tStatus } = useLanguage();

  const [sectionTab, setSectionTab] = useState(() => {
    const tab = searchParams.get('tab');
    return tab === 'hotels' || tab === 'transport' ? tab : 'tours';
  });
  const [bookings, setBookings] = useState([]);
  const [hotelBookings, setHotelBookings] = useState([]);
  const [transportBookings, setTransportBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [payingId, setPayingId] = useState(null);
  const [payMode, setPayMode] = useState('gateway');
  const [gateway, setGateway] = useState('chapa');
  const [payMethod, setPayMethod] = useState('card');
  const [payRef, setPayRef] = useState('');

  const [confirmCancelId, setConfirmCancelId] = useState(null);

  const [reviewingBooking, setReviewingBooking] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [submittingId, setSubmittingId] = useState(null);

  const paymentMethods = [
    { id: 'card', label: t('myBookings.cardMethod') },
    { id: 'bank_transfer', label: t('myBookings.bankMethod') },
    { id: 'mobile_money', label: t('myBookings.mobileMethod') },
  ];

  const loadBookings = async () => {
    setLoading(true);
    setError('');
    try {
      const [tourData, hotelData, transportData] = await Promise.all([
        bookingApi.getMyBookings(),
        hotelApi.getMyBookings(),
        transportApi.getMyBookings(),
      ]);
      setBookings(tourData);
      setHotelBookings(hotelData);
      setTransportBookings(transportData);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load your bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tab = searchParams.get('tab');
    setSectionTab(tab === 'hotels' || tab === 'transport' ? tab : 'tours');
  }, [searchParams]);

  useEffect(() => {
    loadBookings();
  }, []);

  const handleCancelHotel = async (id) => {
    setError('');
    setNotice('');
    setSubmittingId(`h-${id}`);
    try {
      await hotelApi.cancelBooking(id);
      setNotice(`Hotel stay #${id} cancelled.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel hotel stay');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCancelTransport = async (id) => {
    setError('');
    setNotice('');
    setSubmittingId(`t-${id}`);
    try {
      await transportApi.cancelBooking(id);
      setNotice(`Transfer #${id} cancelled.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel transfer');
    } finally {
      setSubmittingId(null);
    }
  };

  const [mobilePayTarget, setMobilePayTarget] = useState(null);
  const [mobilePhone, setMobilePhone] = useState(() => user?.phone || '+2519');
  const [mobileOtpSession, setMobileOtpSession] = useState(null);
  const [mobileOtpCode, setMobileOtpCode] = useState('');

  const openMobilePay = (type, id, amount) => {
    if (mobilePayTarget?.type === type && mobilePayTarget?.id === id) {
      setMobilePayTarget(null);
      setMobileOtpSession(null);
      setMobileOtpCode('');
      return;
    }
    setError('');
    setNotice('');
    setMobilePayTarget({ type, id, amount });
    setMobilePhone(user?.phone || '+2519');
    setMobileOtpSession(null);
    setMobileOtpCode('');
  };

  const handleRequestMobileOtp = async (e) => {
    e.preventDefault();
    if (!mobilePayTarget) return;
    setError('');
    setNotice('');
    setSubmittingId(`otp-${mobilePayTarget.type}-${mobilePayTarget.id}`);
    try {
      const res = await bookingApi.requestMobileChallenge({
        target_type: mobilePayTarget.type,
        target_id: mobilePayTarget.id,
        phone: mobilePhone,
      });
      setMobileOtpSession(res);
      setMobilePhone(res.phone || mobilePhone);
      setNotice(t('checkout.otpPromptSent', { phone: res.masked_phone }));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send Telebirr verification code');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleVerifyMobileOtp = async (e) => {
    e.preventDefault();
    if (!mobileOtpSession || !mobilePayTarget) return;
    setError('');
    setNotice('');
    setSubmittingId(`verify-${mobilePayTarget.type}-${mobilePayTarget.id}`);
    try {
      await bookingApi.verifyMobileChallenge({
        challenge_id: mobileOtpSession.challenge_id,
        otp_code: mobileOtpCode.trim(),
      });
      const label = mobilePayTarget.type === 'hotel' ? 'Hotel stay' : 'Transfer';
      setNotice(`${label} #${mobilePayTarget.id} confirmed via Telebirr!`);
      setMobilePayTarget(null);
      setMobileOtpSession(null);
      setMobileOtpCode('');
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid Telebirr approval code');
    } finally {
      setSubmittingId(null);
    }
  };

  const renderMobileApprovalBox = (type, id, amount) => {
    if (mobilePayTarget?.type !== type || mobilePayTarget?.id !== id) return null;
    const isSending = submittingId === `otp-${type}-${id}`;
    const isVerifying = submittingId === `verify-${type}-${id}`;

    return (
      <div className="inline-panel" style={{ marginTop: 10 }}>
        <strong style={{ display: 'block', marginBottom: 8, color: 'var(--navy)' }}>
          {t('checkout.telebirrTitle')} — {formatMoney(amount)}
        </strong>

        <form onSubmit={handleRequestMobileOtp}>
          <div className="form-group" style={{ marginBottom: 10 }}>
            <label className="form-label" htmlFor={`mob-phone-${type}-${id}`}>
              {t('checkout.telebirrPhone')}
            </label>
            <input
              id={`mob-phone-${type}-${id}`}
              className="form-control"
              value={mobilePhone}
              onChange={(e) => setMobilePhone(e.target.value)}
              placeholder="+251911000000"
              required
            />
            <small style={{ color: 'var(--muted)' }}>{t('checkout.phoneFormatHint')}</small>
          </div>

          {!mobileOtpSession && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={isSending}>
                {isSending ? t('checkout.sendingOtp') : t('checkout.sendOtpBtn')}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setMobilePayTarget(null)}
              >
                {t('common.cancel')}
              </button>
            </div>
          )}
        </form>

        {mobileOtpSession && (
          <form onSubmit={handleVerifyMobileOtp} style={{ marginTop: 12 }}>
            {mobileOtpSession.dev_otp && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  color: '#1e3a8a',
                  padding: '6px 10px',
                  borderRadius: 6,
                  marginBottom: 10,
                  fontSize: '0.84rem',
                }}
              >
                {t('checkout.devOtpHint')} <strong>{mobileOtpSession.dev_otp}</strong>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 10 }}>
              <label className="form-label" htmlFor={`mob-otp-${type}-${id}`}>
                {t('checkout.otpInputLabel')}
              </label>
              <input
                id={`mob-otp-${type}-${id}`}
                inputMode="numeric"
                maxLength={6}
                className="form-control"
                value={mobileOtpCode}
                onChange={(e) => setMobileOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={t('checkout.otpPlaceholder')}
                required
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={isVerifying || mobileOtpCode.length !== 6}
              >
                {isVerifying
                  ? t('checkout.authorizing')
                  : t('checkout.confirmOtpPay', { amount: formatMoney(amount) })}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={isSending}
                onClick={handleRequestMobileOtp}
              >
                {t('checkout.resendOtp')}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setMobilePayTarget(null)}
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  };

  const stats = useMemo(() => {
    const pending = bookings.filter((b) => b.status === 'pending').length;
    const confirmed = bookings.filter((b) => b.status === 'confirmed').length;
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const totalPaid = bookings
      .filter((b) => b.payment_status === 'paid')
      .reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    return { total: bookings.length, pending, confirmed, completed, totalPaid };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const canCancelBooking = (b) => {
    if (b.status === 'cancelled' || b.status === 'completed') return false;
    const today = new Date().toISOString().slice(0, 10);
    return String(b.start_date).slice(0, 10) > today;
  };

  const canReviewBooking = (b) => {
    if (b.has_reviewed) return false;
    const today = new Date().toISOString().slice(0, 10);
    return b.status === 'completed' || (b.status === 'confirmed' && String(b.end_date).slice(0, 10) < today);
  };

  const handlePaySubmit = async (e, bookingId) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmittingId(bookingId);
    try {
      if (payMode === 'gateway') {
        const res = await bookingApi.initiateGateway({ booking_id: bookingId, gateway });
        if (res.mode === 'live_chapa' && res.checkout_url) {
          window.location.href = res.checkout_url;
          return;
        }
        navigate(`/checkout/${res.tx_ref}`);
        return;
      }

      const res = await bookingApi.pay({
        booking_id: bookingId,
        method: payMethod,
        transaction_ref: payRef.trim() || undefined,
      });
      setPayingId(null);
      setPayRef('');
      setNotice(
        `Payment confirmed (${res.payment.transaction_ref}). Booking #${bookingId} is now confirmed!`
      );
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCancelConfirm = async (bookingId) => {
    setError('');
    setNotice('');
    setSubmittingId(bookingId);
    try {
      await bookingApi.cancel(bookingId);
      setConfirmCancelId(null);
      setNotice(`Booking #${bookingId} has been cancelled and seats were released.`);
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel booking');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewingBooking) return;
    setError('');
    setNotice('');
    setSubmittingId(reviewingBooking.id);
    try {
      await bookingApi.createReview({
        package_id: reviewingBooking.package_id,
        rating: Number(rating),
        comment: comment.trim(),
      });
      setNotice(`Thank you! Your review for "${reviewingBooking.package_title}" has been published.`);
      setReviewingBooking(null);
      setRating(5);
      setComment('');
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit review');
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) return <Loader text={t('myBookings.loading')} />;

  return (
    <div className="container page">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 14,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('myBookings.title')}</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{t('myBookings.subtitle')}</p>
        </div>
        <Link to="/" className="btn btn-primary">
          {t('myBookings.bookAnother')}
        </Link>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-4" style={{ marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-label">{t('myBookings.totalBookings')}</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('myBookings.awaitingPayment')}</div>
          <div className="stat-value" style={{ color: 'var(--warning)' }}>
            {stats.pending}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('myBookings.confirmedUpcoming')}</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {stats.confirmed}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t('myBookings.totalPaid')}</div>
          <div className="stat-value" style={{ color: 'var(--teal)' }}>
            {formatMoney(stats.totalPaid)}
          </div>
        </div>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {/* Tour Bookings vs Hotel Stays Switcher */}
      <div className="pill-row" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`pill-btn ${sectionTab === 'tours' ? 'active' : ''}`}
          onClick={() => {
            setSectionTab('tours');
            setSearchParams({});
          }}
        >
          {t('hotels.myTourBookings', { count: bookings.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${sectionTab === 'hotels' ? 'active' : ''}`}
          onClick={() => {
            setSectionTab('hotels');
            setSearchParams({ tab: 'hotels' });
          }}
        >
          {t('hotels.myHotelStays', { count: hotelBookings.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${sectionTab === 'transport' ? 'active' : ''}`}
          onClick={() => {
            setSectionTab('transport');
            setSearchParams({ tab: 'transport' });
          }}
        >
          {t('transport.myTransfers', { count: transportBookings.length })}
        </button>
      </div>

      {sectionTab === 'tours' && (
        <>
          {/* Status Filter Pills */}
          <div className="pill-row">
        {[
          { key: 'all', label: `${t('common.all')} (${bookings.length})` },
          { key: 'pending', label: `${tStatus('pending')} (${stats.pending})` },
          { key: 'confirmed', label: `${tStatus('confirmed')} (${stats.confirmed})` },
          { key: 'completed', label: `${tStatus('completed')} (${stats.completed})` },
          {
            key: 'cancelled',
            label: `${tStatus('cancelled')} (${bookings.filter((b) => b.status === 'cancelled').length})`,
          },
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

      {filteredBookings.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('myBookings.noBookings')}</h3>
            <p style={{ color: 'var(--muted)' }}>{t('myBookings.noBookingsSub')}</p>
            <Link to="/" className="btn btn-primary">
              {t('myBookings.browseTours')}
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {filteredBookings.map((b) => (
            <article key={b.id} className="booking-card">
              <div className="booking-thumb">
                <img
                  src={getTourismImage(b.destination_image, b.package_id)}
                  alt={b.package_title}
                  onError={handleImageFallback(b.package_id)}
                />
                <div className="card-media-badges">
                  <span className="glass-badge">{t('myBookings.bookingLabel', { id: b.id })}</span>
                </div>
              </div>

              <div className="booking-body">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--teal)' }}>
                      {b.destination_name}, {b.destination_country}
                    </div>
                    <h3 style={{ margin: '4px 0', color: 'var(--navy)' }}>
                      <Link to={`/packages/${b.package_id}`}>{b.package_title}</Link>
                    </h3>
                    <div className="meta-row" style={{ margin: '6px 0 0' }}>
                      <span>
                        {t('myBookings.departure')} {formatDate(b.start_date)} &rarr;{' '}
                        {formatDate(b.end_date)}
                      </span>
                      <span>
                        {t('myBookings.durationLabel')} {b.duration_days} {t('common.days')}
                      </span>
                      <span>
                        {t('myBookings.guestsLabel')} {b.guests}
                      </span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div className="price-tag">{formatMoney(b.total_price)}</div>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 6 }}>
                      <span className={`badge badge-${b.status}`}>{tStatus(b.status)}</span>
                      {b.payment_status && (
                        <span className={`badge badge-${b.payment_status}`}>
                          {tStatus(b.payment_status)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {b.status === 'pending' && b.hold_expires_at && (
                  <div
                    style={{
                      background: 'var(--warning-bg)',
                      color: 'var(--warning)',
                      padding: '8px 12px',
                      borderRadius: 8,
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    {t('myBookings.holdActive', {
                      date: new Date(b.hold_expires_at).toLocaleString(),
                      guests: b.guests,
                    })}
                  </div>
                )}

                {b.payment_status === 'paid' && (
                  <div
                    style={{
                      background: 'var(--success-bg)',
                      color: 'var(--success)',
                      padding: '8px 12px',
                      borderRadius: 8,
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    {t('myBookings.receiptLine', {
                      method: b.payment_method,
                      ref: b.transaction_ref,
                      date: formatDate(b.paid_at),
                    })}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <Link to={`/packages/${b.package_id}`} className="btn btn-outline btn-sm">
                    {t('myBookings.viewPackage')}
                  </Link>
                  <Link to={`/bookings/${b.id}/receipt`} className="btn btn-outline btn-sm">
                    {t('receipt.btnLabel')}
                  </Link>

                  {b.status === 'pending' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setPayingId(payingId === b.id ? null : b.id);
                        setConfirmCancelId(null);
                      }}
                    >
                      {payingId === b.id ? t('myBookings.closePayment') : t('myBookings.payNow')}
                    </button>
                  )}

                  {canCancelBooking(b) && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                      onClick={() => {
                        setConfirmCancelId(confirmCancelId === b.id ? null : b.id);
                        setPayingId(null);
                      }}
                    >
                      {t('myBookings.cancelBooking')}
                    </button>
                  )}

                  {canReviewBooking(b) && (
                    <button
                      type="button"
                      className="btn btn-navy btn-sm"
                      onClick={() => {
                        setReviewingBooking(reviewingBooking?.id === b.id ? null : b);
                        setRating(5);
                        setComment('');
                      }}
                    >
                      {reviewingBooking?.id === b.id
                        ? t('myBookings.closeReview')
                        : t('myBookings.writeReview')}
                    </button>
                  )}

                  {b.has_reviewed && (
                    <span className="badge badge-completed">{t('myBookings.reviewedByYou')}</span>
                  )}
                </div>

                {payingId === b.id && (
                  <form onSubmit={(e) => handlePaySubmit(e, b.id)} className="inline-panel">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 12,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <strong style={{ color: 'var(--navy)' }}>
                        {t('myBookings.completePayment', { amount: formatMoney(b.total_price) })}
                      </strong>
                      <div className="pill-row" style={{ marginBottom: 0 }}>
                        <button
                          type="button"
                          className={`pill-btn ${payMode === 'gateway' ? 'active' : ''}`}
                          onClick={() => setPayMode('gateway')}
                        >
                          {t('myBookings.gatewayTab')}
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${payMode === 'manual' ? 'active' : ''}`}
                          onClick={() => setPayMode('manual')}
                        >
                          {t('myBookings.manualTab')}
                        </button>
                      </div>
                    </div>

                    {payMode === 'gateway' ? (
                      <div className="method-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                        <button
                          type="button"
                          className={`method-option ${gateway === 'chapa' ? 'active' : ''}`}
                          onClick={() => setGateway('chapa')}
                        >
                          {t('myBookings.chapaOption')}
                        </button>
                        <button
                          type="button"
                          className={`method-option ${gateway === 'telebirr' ? 'active' : ''}`}
                          onClick={() => setGateway('telebirr')}
                        >
                          {t('myBookings.telebirrOption')}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="method-grid">
                          {paymentMethods.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              className={`method-option ${payMethod === m.id ? 'active' : ''}`}
                              onClick={() => setPayMethod(m.id)}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor={`pay-ref-${b.id}`}>
                            {t('myBookings.payRefLabel')}
                          </label>
                          <input
                            id={`pay-ref-${b.id}`}
                            className="form-control"
                            value={payRef}
                            onChange={(e) => setPayRef(e.target.value)}
                            placeholder="BANK-2026-8841"
                          />
                        </div>
                      </>
                    )}

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={submittingId === b.id}
                      >
                        {submittingId === b.id
                          ? t('myBookings.processing')
                          : payMode === 'gateway'
                          ? t('myBookings.proceedGateway', {
                              gateway: gateway === 'telebirr' ? 'Telebirr' : 'Chapa',
                            })
                          : t('myBookings.confirmPay', { amount: formatMoney(b.total_price) })}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setPayingId(null)}
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  </form>
                )}

                {confirmCancelId === b.id && (
                  <div className="inline-panel" style={{ borderColor: '#fecaca', background: '#fff5f5' }}>
                    <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--danger)' }}>
                      <strong>{t('myBookings.cancelPrompt', { id: b.id, guests: b.guests })}</strong>
                      {b.payment_status === 'paid' ? t('myBookings.cancelRefundNote') : ''}
                    </p>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={submittingId === b.id}
                        onClick={() => handleCancelConfirm(b.id)}
                      >
                        {submittingId === b.id
                          ? t('myBookings.cancelling')
                          : t('myBookings.yesCancelBooking')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setConfirmCancelId(null)}
                      >
                        {t('myBookings.keepBooking')}
                      </button>
                    </div>
                  </div>
                )}

                {reviewingBooking?.id === b.id && (
                  <form onSubmit={handleReviewSubmit} className="inline-panel">
                    <strong style={{ display: 'block', marginBottom: 10, color: 'var(--navy)' }}>
                      {t('myBookings.ratePrompt', { title: b.package_title })}
                    </strong>

                    <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`star-btn ${star <= rating ? 'filled' : ''}`}
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                        >
                          ★
                        </button>
                      ))}
                      <span style={{ alignSelf: 'center', fontSize: '0.86rem', color: 'var(--muted)' }}>
                        {t('packageDetails.starsCount', { rating })}
                      </span>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor={`rev-comment-${b.id}`}>
                        {t('myBookings.yourReview')}
                      </label>
                      <textarea
                        id={`rev-comment-${b.id}`}
                        rows={3}
                        className="form-control"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder={t('myBookings.reviewPlaceholder')}
                        required
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={submittingId === b.id}
                      >
                        {submittingId === b.id
                          ? t('packageDetails.publishing')
                          : t('packageDetails.submitReview')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setReviewingBooking(null)}
                      >
                        {t('common.close')}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
        </>
      )}

      {sectionTab === 'hotels' && (
        hotelBookings.length === 0 ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('hotels.noHotelBookings')}</h3>
              <p style={{ color: 'var(--muted)' }}>{t('hotels.noHotelBookingsSub')}</p>
              <Link to="/hotels" className="btn btn-primary">
                {t('hotels.browseHotels')}
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {hotelBookings.map((hb) => (
              <article key={hb.id} className="booking-card">
                <div className="booking-thumb">
                  <img
                    src={getTourismImage(hb.hotel_image, hb.hotel_id)}
                    alt={hb.hotel_name}
                    onError={handleImageFallback(hb.hotel_id)}
                  />
                  <div className="card-media-badges">
                    <span className="glass-badge">
                      {t('hotels.hotelStayLabel', { id: hb.id })}
                    </span>
                  </div>
                </div>

                <div className="booking-body">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--teal)' }}>
                        {hb.destination_name}, {hb.destination_country}
                      </div>
                      <h3 style={{ margin: '4px 0', color: 'var(--navy)' }}>
                        <Link to={`/hotels/${hb.hotel_id}`}>{hb.hotel_name}</Link>
                      </h3>
                      <div className="meta-row" style={{ margin: '6px 0 0' }}>
                        <span>
                          {t('hotels.checkInOut', {
                            inDate: formatDate(hb.check_in),
                            outDate: formatDate(hb.check_out),
                          })}
                        </span>
                        <span>
                          &bull;{' '}
                          {t('hotels.roomsGuests', { rooms: hb.rooms, guests: hb.guests })}
                        </span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div className="price-tag">{formatMoney(hb.total_price)}</div>
                      <span className={`badge badge-${hb.status}`} style={{ marginTop: 6 }}>
                        {tStatus(hb.status)}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <Link to={`/hotels/${hb.hotel_id}`} className="btn btn-outline btn-sm">
                      {t('hotels.bookStay')}
                    </Link>

                    {hb.status === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={submittingId === `h-${hb.id}`}
                        onClick={() => openMobilePay('hotel', hb.id, hb.total_price)}
                      >
                        {t('hotels.confirmPayStay')}
                      </button>
                    )}

                    {(hb.status === 'pending' || hb.status === 'confirmed') &&
                      String(hb.check_in).slice(0, 10) > new Date().toISOString().slice(0, 10) && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                          disabled={submittingId === `h-${hb.id}`}
                          onClick={() => handleCancelHotel(hb.id)}
                        >
                          {t('hotels.cancelStay')}
                        </button>
                      )}
                  </div>
                  {renderMobileApprovalBox('hotel', hb.id, hb.total_price)}
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {sectionTab === 'transport' && (
        transportBookings.length === 0 ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('transport.noTransfers')}</h3>
              <p style={{ color: 'var(--muted)' }}>{t('transport.noTransfersSub')}</p>
              <Link to="/transport" className="btn btn-primary">
                {t('transport.browseTransport')}
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {transportBookings.map((tb) => (
              <article key={tb.id} className="booking-card">
                <div className="booking-thumb">
                  <img
                    src={getTourismImage(tb.route_image, tb.route_id)}
                    alt={tb.route_title}
                    onError={handleImageFallback(tb.route_id)}
                  />
                  <div className="card-media-badges">
                    <span className="glass-badge">
                      {t('transport.transferLabel', { id: tb.id })}
                    </span>
                  </div>
                </div>

                <div className="booking-body">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--teal)' }}>
                        {tb.destination_name ? `${tb.destination_name} • ` : ''}
                        {tb.vehicle_type}
                      </div>
                      <h3 style={{ margin: '4px 0', color: 'var(--navy)' }}>
                        <Link to="/transport">{tb.route_title}</Link>
                      </h3>
                      <div className="meta-row" style={{ margin: '6px 0 0' }}>
                        <span>
                          {tb.origin} &rarr; {tb.dropoff}
                        </span>
                        <span>&bull; {formatDate(tb.travel_date)}</span>
                        {tb.departure_time && <span>&bull; {tb.departure_time}</span>}
                        <span>
                          &bull; {tb.passengers} {t('transport.passengers')}
                        </span>
                      </div>
                      {tb.pickup_location && (
                        <div style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: 6 }}>
                          {t('transport.pickupLocation')}: {tb.pickup_location}
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div className="price-tag">{formatMoney(tb.total_price)}</div>
                      <span className={`badge badge-${tb.status}`} style={{ marginTop: 6 }}>
                        {tStatus(tb.status)}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <Link to="/transport" className="btn btn-outline btn-sm">
                      {t('transport.browseTransport')}
                    </Link>

                    {tb.status === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={submittingId === `t-${tb.id}`}
                        onClick={() => openMobilePay('transport', tb.id, tb.total_price)}
                      >
                        {t('transport.confirmPayTransfer')}
                      </button>
                    )}

                    {(tb.status === 'pending' || tb.status === 'confirmed') &&
                      String(tb.travel_date).slice(0, 10) >= new Date().toISOString().slice(0, 10) && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                          disabled={submittingId === `t-${tb.id}`}
                          onClick={() => handleCancelTransport(tb.id)}
                        >
                          {t('transport.cancelTransfer')}
                        </button>
                      )}
                  </div>
                  {renderMobileApprovalBox('transport', tb.id, tb.total_price)}
                </div>
              </article>
            ))}
          </div>
        )
      )}
    </div>
  );
}
