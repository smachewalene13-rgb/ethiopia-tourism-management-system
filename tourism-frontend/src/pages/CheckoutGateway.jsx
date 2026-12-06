import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { bookingApi } from '../api/bookingApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate, formatMoney } from '../utils/media';

const CHAPA_OPTIONS = ['Telebirr', 'CBE Birr', 'Amole', 'Visa / Mastercard'];

export default function CheckoutGateway() {
  const { txRef } = useParams();
  const { user } = useAuth();
  const { t, tStatus } = useLanguage();

  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [phone, setPhone] = useState(() => user?.phone || '+2519');
  const [channel, setChannel] = useState('Telebirr');
  const [otpSession, setOtpSession] = useState(null);
  const [otpCode, setOtpCode] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    bookingApi
      .getTransaction(txRef)
      .then((data) => {
        setTx(data);
        if (data?.mobile_phone) {
          setPhone(data.mobile_phone);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load payment session'))
      .finally(() => setLoading(false));
  }, [txRef]);

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    setRequestingOtp(true);
    try {
      const res = await bookingApi.requestTelebirrOtp(txRef, phone);
      setOtpSession(res);
      setPhone(res.phone || phone);
      setNotice(t('checkout.otpPromptSent', { phone: res.masked_phone }));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send Telebirr verification code');
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleOutcome = async (action) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await bookingApi.verifyGateway(
        txRef,
        action,
        action === 'paid' && isTelebirr ? otpCode.trim() : undefined
      );
      setTx((prev) => ({
        ...prev,
        status: res.payment.status,
        paid_at: res.payment.paid_at,
        booking_status: res.booking.status,
      }));
    } catch (err) {
      setError(err.response?.data?.message || 'Payment verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Loader text={t('checkout.loading')} />;

  if (error && !tx) {
    return (
      <div className="container page" style={{ maxWidth: 620 }}>
        <div className="alert alert-error">{error}</div>
        <Link to="/my-bookings" className="btn btn-outline">
          {t('checkout.backToBookings')}
        </Link>
      </div>
    );
  }

  const isTelebirr = tx.method === 'telebirr';
  const brandColor = isTelebirr ? '#0284c7' : '#0d6e6e';
  const gatewayTitle = isTelebirr ? t('checkout.telebirrTitle') : t('checkout.chapaTitle');

  return (
    <div className="container page" style={{ maxWidth: 680 }}>
      <div style={{ marginBottom: 14 }}>
        <Link to="/my-bookings" style={{ color: 'var(--teal)', fontWeight: 600, fontSize: '0.9rem' }}>
          {t('checkout.backToBookings')}
        </Link>
      </div>

      <div className="card">
        <div
          style={{
            background: brandColor,
            color: '#fff',
            padding: '22px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.88 }}>
              {t('checkout.kicker')}
            </div>
            <h2 style={{ margin: '4px 0 0' }}>{gatewayTitle}</h2>
          </div>
          <span className="glass-badge" style={{ fontSize: '0.82rem' }}>
            {tx.transaction_ref}
          </span>
        </div>

        <div className="card-body">
          {notice && <div className="alert alert-success">{notice}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          <div
            style={{
              background: '#f8fafc',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: 16,
              marginBottom: 20,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--teal)', fontWeight: 700 }}>
                {tx.destination_name} &bull; #{tx.booking_id}
              </div>
              <strong style={{ fontSize: '1.06rem', color: 'var(--navy)' }}>
                {tx.package_title}
              </strong>
              <div style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: 4 }}>
                {formatDate(tx.start_date)} &rarr; {formatDate(tx.end_date)} &bull; {tx.guests}{' '}
                {t('common.guests')}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', fontWeight: 700 }}>
                {t('checkout.amountDue')}
              </div>
              <div className="price-tag">{formatMoney(tx.amount)}</div>
              <span className={`badge badge-${tx.status}`} style={{ marginTop: 4 }}>
                {t('checkout.paymentLabel')} {tStatus(tx.status)}
              </span>
            </div>
          </div>

          {tx.status === 'paid' && (
            <div className="alert alert-success">
              <strong>
                {t('checkout.confirmedMsg', {
                  id: tx.booking_id,
                  status: tStatus(tx.booking_status),
                })}
              </strong>{' '}
              <code>{tx.transaction_ref}</code>
              <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link to="/my-bookings" className="btn btn-primary btn-sm">
                  {t('checkout.viewConfirmed')}
                </Link>
                <Link to={`/bookings/${tx.booking_id}/receipt`} className="btn btn-outline btn-sm">
                  {t('receipt.btnLabel')}
                </Link>
              </div>
            </div>
          )}

          {tx.status === 'failed' && (
            <div className="alert alert-error">
              <strong>{t('checkout.failedMsg', { id: tx.booking_id })}</strong>
              <div style={{ marginTop: 14 }}>
                <Link to="/my-bookings" className="btn btn-outline btn-sm">
                  {t('checkout.returnMyBookings')}
                </Link>
              </div>
            </div>
          )}

          {tx.status === 'pending' && (
            <div>
              {!isTelebirr && (
                <div className="form-group">
                  <span className="form-label">{t('checkout.chooseChannel')}</span>
                  <div className="pill-row" style={{ marginBottom: 0 }}>
                    {CHAPA_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`pill-btn ${channel === opt ? 'active' : ''}`}
                        onClick={() => setChannel(opt)}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleRequestOtp}>
                <div className="form-group">
                  <label className="form-label" htmlFor="gw-phone">
                    {isTelebirr
                      ? t('checkout.telebirrPhone')
                      : t('checkout.channelAccount', { channel })}
                  </label>
                  <input
                    id="gw-phone"
                    className="form-control"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+251911000000"
                    required={isTelebirr}
                  />
                  {isTelebirr && (
                    <small style={{ color: 'var(--muted)', display: 'block', marginTop: 5 }}>
                      {t('checkout.phoneFormatHint')}
                    </small>
                  )}
                </div>

                {isTelebirr && !otpSession && !tx.otp_requested && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{ flex: 1, minWidth: 200 }}
                      disabled={requestingOtp}
                    >
                      {requestingOtp ? t('checkout.sendingOtp') : t('checkout.sendOtpBtn')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                      disabled={submitting}
                      onClick={() => handleOutcome('failed')}
                    >
                      {t('checkout.cancelPayment')}
                    </button>
                  </div>
                )}
              </form>

              {isTelebirr && (otpSession || tx.otp_requested) && (
                <div className="inline-panel" style={{ marginTop: 16 }}>
                  {otpSession?.dev_otp && (
                    <div
                      style={{
                        background: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        color: '#1e3a8a',
                        padding: '8px 12px',
                        borderRadius: 8,
                        marginBottom: 12,
                        fontSize: '0.86rem',
                      }}
                    >
                      {t('checkout.devOtpHint')} <strong>{otpSession.dev_otp}</strong>
                    </div>
                  )}

                  <div className="form-group" style={{ marginBottom: 14 }}>
                    <label className="form-label" htmlFor="gw-otp">
                      {t('checkout.otpInputLabel')}
                    </label>
                    <input
                      id="gw-otp"
                      inputMode="numeric"
                      maxLength={6}
                      className="form-control"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={t('checkout.otpPlaceholder')}
                    />
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ flex: 1, minWidth: 200 }}
                      disabled={submitting || otpCode.length !== 6}
                      onClick={() => handleOutcome('paid')}
                    >
                      {submitting
                        ? t('checkout.authorizing')
                        : t('checkout.confirmOtpPay', { amount: formatMoney(tx.amount) })}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={requestingOtp}
                      onClick={handleRequestOtp}
                    >
                      {t('checkout.resendOtp')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                      disabled={submitting}
                      onClick={() => handleOutcome('failed')}
                    >
                      {t('checkout.cancelPayment')}
                    </button>
                  </div>
                </div>
              )}

              {!isTelebirr && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 18 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1, minWidth: 200 }}
                    disabled={submitting}
                    onClick={() => handleOutcome('paid')}
                  >
                    {submitting
                      ? t('checkout.authorizing')
                      : t('checkout.authorizePay', { amount: formatMoney(tx.amount) })}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                    disabled={submitting}
                    onClick={() => handleOutcome('failed')}
                  >
                    {t('checkout.cancelPayment')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
