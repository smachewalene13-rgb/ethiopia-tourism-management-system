import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import WishlistButton from './WishlistButton';
import { formatDate, formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

export default function PackageCard({ pkg }) {
  const { t, tStatus } = useLanguage();
  const imageSrc = getTourismImage(pkg.destination_image, pkg.id);

  return (
    <article className="card card-hover">
      <div className="card-media">
        <img
          src={imageSrc}
          alt={`${pkg.title} in ${pkg.destination_name}`}
          onError={handleImageFallback(pkg.id)}
          loading="lazy"
        />
        <div className="card-media-badges">
          <span className="glass-badge">
            {pkg.destination_name}, {pkg.destination_country}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="badge badge-teal">{tStatus(pkg.difficulty || 'easy')}</span>
            <WishlistButton itemType="package" itemId={pkg.id} />
          </div>
        </div>
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase' }}>
            {pkg.destination_region || t('nav.tours')}
          </span>
          <span className="star-rating" style={{ fontSize: '0.84rem' }}>
            ★ {Number(pkg.avg_rating || 0) > 0 ? pkg.avg_rating : t('home.newRating')}
            {pkg.review_count > 0 && (
              <span style={{ color: 'var(--muted)', fontWeight: 500 }}> ({pkg.review_count})</span>
            )}
          </span>
        </div>

        <h3 style={{ margin: '6px 0 6px', fontSize: '1.12rem', color: 'var(--navy)' }}>
          {pkg.title}
        </h3>

        <p className="line-clamp-2" style={{ margin: 0, color: 'var(--muted)', fontSize: '0.88rem' }}>
          {pkg.description}
        </p>

        <div className="meta-row" style={{ marginTop: 'auto', paddingTop: 12 }}>
          <span>
            {pkg.duration_days} {t('common.days')}
          </span>
          <span>
            &bull; {t('home.maxLabel')} {pkg.max_group_size}
          </span>
          <span>
            &bull;{' '}
            {pkg.next_departure
              ? `${formatDate(pkg.next_departure)} (${pkg.upcoming_seats} ${t('common.seats')})`
              : t('home.checkDepartures')}
          </span>
        </div>

        <div className="card-footer-row">
          <div>
            <span className="price-tag">{formatMoney(pkg.price)}</span>
            <span className="price-unit"> {t('common.perGuest')}</span>
          </div>
          <Link to={`/packages/${pkg.id}`} className="btn btn-primary btn-sm">
            {t('home.viewDetails')}
          </Link>
        </div>
      </div>
    </article>
  );
}
