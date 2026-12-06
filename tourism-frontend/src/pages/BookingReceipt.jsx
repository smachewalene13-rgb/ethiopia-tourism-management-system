import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { bookingApi } from '../api/bookingApi';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate, formatMoney } from '../utils/media';

export default function BookingReceipt() {
  const { id } = useParams();
  const { t, tStatus } = useLanguage();
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    bookingApi
      .getReceipt(id)
      .then((data) => {
        if (!cancelled) setReceipt(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || 'Failed to load booking receipt');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <Loader text={t('common.loading')} />;

  if (error || !receipt) {
    return (
      <div className="container page">
        <div className="alert alert-error">{error || 'Receipt not found'}</div>
        <Link to="/my-bookings" className="btn btn-outline btn-sm">
          {t('receipt.backToBookings')}
        </Link>
      </div>
    );
  }

  return (
    <div className="container page" style={{ maxWidth: 880 }}>
      <div
        className="no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 18,
        }}
      >
        <Link to={-1} className="btn btn-outline btn-sm">
          {t('receipt.back')}
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          {t('receipt.printPdfBtn')}
        </button>
      </div>

      <article className="card receipt-sheet">
        <div
          style={{
            background: 'linear-gradient(120deg, #0b2239 0%, #0d5c63 100%)',
            color: '#fff',
            padding: '28px 32px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <div style={{ fontSize: '0.82rem', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.85 }}>
              {t('receipt.officialHeader')}
            </div>
            <h1 style={{ margin: '6px 0 4px', fontSize: '1.65rem' }}>
              {t('receipt.receiptTitle', { id: receipt.id })}
            </h1>
            <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>
              {t('receipt.issuedOn', { date: formatDate(receipt.created_at) })}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className={`badge badge-${receipt.status}`} style={{ fontSize: '0.86rem', padding: '6px 12px' }}>
              {tStatus(receipt.status)}
            </span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 10 }}>
              {formatMoney(receipt.total_price)}
            </div>
          </div>
        </div>

        <div className="card-body" style={{ padding: '28px 32px', display: 'grid', gap: 24 }}>
          <div className="grid grid-2" style={{ gap: 20 }}>
            <div className="inline-panel" style={{ marginTop: 0 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase' }}>
                {t('receipt.travelerSection')}
              </div>
              <h3 style={{ margin: '6px 0 4px', color: 'var(--navy)' }}>{receipt.tourist_name}</h3>
              <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{receipt.tourist_email}</div>
              {receipt.tourist_phone && (
                <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{receipt.tourist_phone}</div>
              )}
            </div>

            <div className="inline-panel" style={{ marginTop: 0 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase' }}>
                {t('receipt.paymentSection')}
              </div>
              <h3 style={{ margin: '6px 0 4px', color: 'var(--navy)' }}>
                {receipt.payment_status ? tStatus(receipt.payment_status) : t('receipt.unpaidHold')}
              </h3>
              <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
                {t('receipt.methodLabel')}: {receipt.payment_method || '—'}
              </div>
              <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
                {t('receipt.txRefLabel')}: <code>{receipt.transaction_ref || '—'}</code>
              </div>
              {receipt.paid_at && (
                <div style={{ color: 'var(--muted)', fontSize: '0.86rem', marginTop: 4 }}>
                  {t('receipt.paidAtLabel')}: {formatDate(receipt.paid_at)}
                </div>
              )}
            </div>
          </div>

          <section style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase' }}>
              {t('receipt.itinerarySection')}
            </div>
            <h2 style={{ margin: '6px 0 8px', color: 'var(--navy)' }}>{receipt.package_title}</h2>
            <p style={{ margin: '0 0 14px', color: '#334155', lineHeight: 1.55 }}>
              {receipt.package_description}
            </p>

            <div className="grid grid-3" style={{ gap: 12 }}>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{t('receipt.destinationLabel')}</div>
                <strong>
                  {receipt.destination_name}
                  {receipt.destination_region ? `, ${receipt.destination_region}` : ''}
                </strong>
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{t('receipt.datesLabel')}</div>
                <strong>
                  {formatDate(receipt.start_date)} &rarr; {formatDate(receipt.end_date)}
                </strong>
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{t('receipt.guideLabel')}</div>
                <strong>{receipt.guide_name || t('receipt.guidePending')}</strong>
                {receipt.guide_languages && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{receipt.guide_languages}</div>
                )}
              </div>
            </div>
          </section>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('receipt.descriptionCol')}</th>
                  <th>{t('receipt.unitPriceCol')}</th>
                  <th>{t('common.guests')}</th>
                  <th style={{ textAlign: 'right' }}>{t('receipt.lineTotalCol')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>{receipt.package_title}</strong> ({receipt.duration_days}{' '}
                    {t('common.days')})
                  </td>
                  <td>{formatMoney(receipt.unit_price)}</td>
                  <td>{receipt.guests}</td>
                  <td style={{ textAlign: 'right' }}>
                    <strong>{formatMoney(receipt.total_price)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border)',
              paddingTop: 14,
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontSize: '0.84rem',
              color: 'var(--muted)',
            }}
          >
            <span>{t('receipt.footerNote')}</span>
            <span>Schedule #{receipt.schedule_id}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
