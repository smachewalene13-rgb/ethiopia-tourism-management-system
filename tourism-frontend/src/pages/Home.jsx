import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { packageApi } from '../api/packageApi';
import { hotelApi } from '../api/hotelApi';
import { useLanguage } from '../context/LanguageContext';
import PackageCard from '../components/PackageCard';
import Loader from '../components/Loader';
import {
  HERO_BANNER_IMAGE,
  formatMoney,
  getTourismImage,
  handleImageFallback,
} from '../utils/media';

const BUDGET_RANGES = {
  '': { min: '', max: '' },
  'under-20000': { min: '', max: '20000' },
  '20000-30000': { min: '20000', max: '30000' },
  '30000-plus': { min: '30000', max: '' },
};

function getBudgetKey(min, max) {
  if (!min && max === '20000') return 'under-20000';
  if (min === '20000' && max === '30000') return '20000-30000';
  if (min === '30000' && !max) return '30000-plus';
  return '';
}

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useLanguage();

  const [filters, setFilters] = useState({
    destination: searchParams.get('destination') || '',
    difficulty: searchParams.get('difficulty') || '',
    duration: searchParams.get('duration') || '',
    budget: getBudgetKey(searchParams.get('min') || '', searchParams.get('max') || ''),
  });

  const [packages, setPackages] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const query = {
      destination: searchParams.get('destination') || '',
      difficulty: searchParams.get('difficulty') || '',
      duration: searchParams.get('duration') || '',
      min: searchParams.get('min') || '',
      max: searchParams.get('max') || '',
      q: searchParams.get('q') || '',
    };

    setFilters({
      destination: query.destination,
      difficulty: query.difficulty,
      duration: query.duration,
      budget: getBudgetKey(query.min, query.max),
    });

    const cleanParams = Object.fromEntries(
      Object.entries(query).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );

    setLoading(true);
    setError('');
    Promise.all([
      packageApi.getPackages(cleanParams),
      destinations.length ? Promise.resolve(destinations) : packageApi.getDestinations(),
      hotels.length ? Promise.resolve(hotels) : hotelApi.getHotels(),
    ])
      .then(([pkgList, destList, hotelList]) => {
        setPackages(pkgList);
        if (!destinations.length) setDestinations(destList);
        if (!hotels.length) setHotels(hotelList);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load Ethiopian tours');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    const range = BUDGET_RANGES[filters.budget] || { min: '', max: '' };
    const nextParams = Object.fromEntries(
      Object.entries({
        destination: filters.destination,
        difficulty: filters.difficulty,
        duration: filters.duration,
        min: range.min,
        max: range.max,
      }).filter(([, v]) => String(v).trim() !== '')
    );
    setSearchParams(nextParams);
    document.getElementById('tours')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleReset = () => {
    setFilters({ destination: '', difficulty: '', duration: '', budget: '' });
    setSearchParams({});
  };

  const popularDestinations = destinations.slice(0, 5);
  const hasActiveFilters = Array.from(searchParams.keys()).length > 0;

  return (
    <div>
      {/* Hero Section */}
      <section
        className="travivu-hero"
        style={{ backgroundImage: `url(${HERO_BANNER_IMAGE})` }}
      >
        <div className="container travivu-hero-content">
          <h1>{t('home.heroTitle')}</h1>
          <p className="travivu-hero-sub">{t('home.heroSubtitle')}</p>

          <form onSubmit={handleSearch} className="travivu-search-pill">
            <div className="search-field">
              <span className="search-field-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z" />
                  <circle cx="12" cy="9.5" r="2.5" />
                </svg>
              </span>
              <div className="search-field-text">
                <label className="search-field-label" htmlFor="hero-location">
                  {t('home.location')}
                </label>
                <select
                  id="hero-location"
                  className="search-field-select"
                  value={filters.destination}
                  onChange={(e) => setFilters((p) => ({ ...p, destination: e.target.value }))}
                >
                  <option value="">{t('home.whereTo')}</option>
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}, {d.country}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="search-field">
              <span className="search-field-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="4" y="7" width="16" height="13" rx="2" />
                  <path d="M9 7V5a3 3 0 0 1 6 0v2" />
                </svg>
              </span>
              <div className="search-field-text">
                <label className="search-field-label" htmlFor="hero-type">
                  {t('home.tripType')}
                </label>
                <select
                  id="hero-type"
                  className="search-field-select"
                  value={filters.difficulty}
                  onChange={(e) => setFilters((p) => ({ ...p, difficulty: e.target.value }))}
                >
                  <option value="">{t('home.anyType')}</option>
                  <option value="easy">{t('home.easyCultural')}</option>
                  <option value="moderate">{t('home.moderateHighland')}</option>
                  <option value="challenging">{t('home.challengingTrek')}</option>
                </select>
              </div>
            </div>

            <div className="search-field">
              <span className="search-field-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="17" rx="2" />
                  <path d="M8 2v4M16 2v4M3 10h18" />
                </svg>
              </span>
              <div className="search-field-text">
                <label className="search-field-label" htmlFor="hero-duration">
                  {t('home.duration')}
                </label>
                <select
                  id="hero-duration"
                  className="search-field-select"
                  value={filters.duration}
                  onChange={(e) => setFilters((p) => ({ ...p, duration: e.target.value }))}
                >
                  <option value="">{t('home.anyDuration')}</option>
                  <option value="short">{t('home.shortDays')}</option>
                  <option value="medium">{t('home.mediumDays')}</option>
                  <option value="long">{t('home.longDays')}</option>
                </select>
              </div>
            </div>

            <div className="search-field">
              <span className="search-field-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <circle cx="7" cy="7" r="1.5" />
                </svg>
              </span>
              <div className="search-field-text">
                <label className="search-field-label" htmlFor="hero-price">
                  {t('home.price')}
                </label>
                <select
                  id="hero-price"
                  className="search-field-select"
                  value={filters.budget}
                  onChange={(e) => setFilters((p) => ({ ...p, budget: e.target.value }))}
                >
                  <option value="">{t('home.anyBudget')}</option>
                  <option value="under-20000">{t('home.under20k')}</option>
                  <option value="20000-30000">{t('home.mid20_30k')}</option>
                  <option value="30000-plus">{t('home.over30k')}</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-orange travivu-search-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              {t('common.search')}
            </button>
          </form>

          <div className="travivu-trust-row">
            <span className="travivu-trust-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M8.5 12.5l2.5 2.5 4.5-5" />
              </svg>
              {t('home.bestPrice')}
            </span>
            <span className="travivu-trust-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M8.5 12.5l2.5 2.5 4.5-5" />
              </svg>
              {t('home.support247')}
            </span>
            <span className="travivu-trust-item">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M8.5 12.5l2.5 2.5 4.5-5" />
              </svg>
              {t('home.trustedThousands')}
            </span>
          </div>
        </div>
      </section>

      {/* Popular Ethiopian Destinations Showcase */}
      <section className="container" style={{ paddingTop: 48, paddingBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <div className="section-kicker">{t('home.topDestinations')}</div>
            <h2 style={{ margin: 0, color: 'var(--navy)', fontSize: '1.7rem' }}>
              {t('home.popularDestinations')}
            </h2>
          </div>
          <Link
            to="/destinations"
            style={{ color: '#2563eb', fontWeight: 700, fontSize: '0.92rem' }}
          >
            {t('home.viewAllDest')}
          </Link>
        </div>

        <div className="popular-dest-grid">
          {popularDestinations.map((dest) => (
            <Link
              key={dest.id}
              to={`/?destination=${dest.id}#tours`}
              className="popular-dest-card"
              onClick={() =>
                setTimeout(() => {
                  document.getElementById('tours')?.scrollIntoView({ behavior: 'smooth' });
                }, 80)
              }
            >
              <img
                src={getTourismImage(dest.image_url, dest.id)}
                alt={`${dest.name}, ${dest.country}`}
                onError={handleImageFallback(dest.id)}
                loading="lazy"
              />
              <div className="popular-dest-overlay">
                <div style={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.25 }}>
                  {dest.name}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.9)', marginTop: 3 }}>
                  <span style={{ color: '#fbbf24' }}>★</span> {dest.region} &bull; {dest.package_count}{' '}
                  {dest.package_count === 1 ? t('home.tourWord') : t('home.toursWord')}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section id="why-us" className="container" style={{ paddingTop: 48, paddingBottom: 16 }}>
        <div style={{ textAlign: 'center', maxWidth: 600, margin: '0 auto 26px' }}>
          <div className="section-kicker">{t('home.whyChooseUs')}</div>
          <h2 style={{ margin: 0, color: 'var(--navy)', fontSize: '1.7rem' }}>
            {t('home.servicesTrust')}
          </h2>
        </div>

        <div className="grid grid-4">
          <div className="card">
            <div className="card-body">
              <strong style={{ color: 'var(--navy)' }}>{t('home.seatLockTitle')}</strong>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: '0.86rem' }}>
                {t('home.seatLockDesc')}
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <strong style={{ color: 'var(--navy)' }}>{t('home.guidesTitle')}</strong>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: '0.86rem' }}>
                {t('home.guidesDesc')}
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <strong style={{ color: 'var(--navy)' }}>{t('home.paymentsTitle')}</strong>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: '0.86rem' }}>
                {t('home.paymentsDesc')}
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <strong style={{ color: 'var(--navy)' }}>{t('home.reviewsTitle')}</strong>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: '0.86rem' }}>
                {t('home.reviewsDesc')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Ethiopian Tour Packages */}
      <section id="tours" className="container" style={{ paddingTop: 48, paddingBottom: 24 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <div className="section-kicker">{t('home.curatedItineraries')}</div>
            <h2 style={{ margin: 0, color: 'var(--navy)' }}>{t('home.ethiopianPackages')}</h2>
            <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.92rem' }}>
              {t('home.showingPackages', {
                count: packages.length,
                unit: packages.length === 1 ? t('home.packageSingular') : t('home.packagePlural'),
              })}
            </p>
          </div>
          {hasActiveFilters && (
            <button type="button" onClick={handleReset} className="btn btn-outline btn-sm">
              {t('home.clearFilters')}
            </button>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <Loader text={t('home.loadingPackages')} />
        ) : packages.length === 0 ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('home.noMatchTitle')}</h3>
              <p style={{ color: 'var(--muted)' }}>{t('home.noMatchDesc')}</p>
              <button type="button" onClick={handleReset} className="btn btn-orange">
                {t('home.showAllTours')}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-3">
            {packages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        )}
      </section>

      {/* Ethiopian Hotels & Lodges Showcase */}
      <section id="hotels" className="container page">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <div className="section-kicker">{t('home.hotelsKicker')}</div>
            <h2 style={{ margin: 0, color: 'var(--navy)' }}>{t('home.hotelsTitle')}</h2>
          </div>
          <Link to="/hotels" style={{ color: '#2563eb', fontWeight: 700, fontSize: '0.92rem' }}>
            {t('hotels.viewAllHotels')}
          </Link>
        </div>

        <div className="grid grid-3">
          {hotels.slice(0, 3).map((h, idx) => (
            <article key={h.id} className="card card-hover">
              <div className="card-media card-media-lg">
                <img
                  src={getTourismImage(h.image_url, h.id || idx)}
                  alt={h.name}
                  onError={handleImageFallback(h.id || idx)}
                  loading="lazy"
                />
                <div className="card-media-badges">
                  <span className="glass-badge">{h.destination_name}</span>
                  <span className="badge badge-teal">{'★'.repeat(h.star_rating)}</span>
                </div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase' }}>
                  {h.destination_region || h.address}
                </span>
                <h4 style={{ margin: '4px 0 4px', color: 'var(--navy)' }}>{h.name}</h4>
                <p className="line-clamp-2" style={{ margin: 0, color: 'var(--muted)', fontSize: '0.86rem' }}>
                  {h.description}
                </p>
                <div className="card-footer-row" style={{ marginTop: 14 }}>
                  <div>
                    <span className="price-tag">{formatMoney(h.price_per_night)}</span>
                    <span className="price-unit"> {t('hotels.perNight')}</span>
                  </div>
                  <Link to={`/hotels/${h.id}`} className="btn btn-primary btn-sm">
                    {t('hotels.bookStay')}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
