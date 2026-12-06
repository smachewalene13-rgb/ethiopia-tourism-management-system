import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { bookingApi } from '../api/bookingApi';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate, formatMoney } from '../utils/media';

const CHAPA_OPTIONS = ['Telebirr', 'CBE Birr', 'Amole', 'Visa / Mastercard'];

export default function CheckoutGateway() {
  const { txRef } = useParams();
  const { t, tStatus } = useLanguage();

  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [phone, setPhone] = useState('+251 9');
  const [channel, setChannel] = useState('Telebirr');

  useEffect(() => {
    setLoading(true);
    setError('');
    bookingApi
      .getTransaction(txRef)
      .then((data) => setTx(data))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load payment session'))
      .finally(() => setLoading(false));
  }, [txRef]);

  const handleOutcome = async (action) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await bookingApi.verifyGateway(txRef, action);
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
              <div style={{ marginTop: 14 }}>
                <Link to="/my-bookings" className="btn btn-primary btn-sm">
                  {t('checkout.viewConfirmed')}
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
                  placeholder="+251 911 000 000"
                />
              </div>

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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
