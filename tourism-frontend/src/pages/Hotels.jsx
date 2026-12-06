import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { hotelApi } from '../api/hotelApi';
import { packageApi } from '../api/packageApi';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import WishlistButton from '../components/WishlistButton';
import { formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

export default function Hotels() {
  const { t } = useLanguage();
  const [hotels, setHotels] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [filters, setFilters] = useState({ q: '', destination: '', stars: '', max: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHotels = async (active = filters) => {
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(
        Object.entries(active).filter(([, v]) => String(v).trim() !== '')
      );
      const [list, dests] = await Promise.all([
        hotelApi.getHotels(clean),
        destinations.length ? Promise.resolve(destinations) : packageApi.getDestinations(),
      ]);
      setHotels(list);
      if (!destinations.length) setDestinations(dests);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load hotels');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHotels({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    loadHotels(filters);
  };

  const handleReset = () => {
    const empty = { q: '', destination: '', stars: '', max: '' };
    setFilters(empty);
    loadHotels(empty);
  };

  return (
    <div className="container page">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('hotels.title')}</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>{t('hotels.subtitle')}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="filter-bar"
        style={{ marginBottom: 28, gridTemplateColumns: '1.6fr 1.2fr 0.9fr 0.9fr auto' }}
      >
        <div className="form-group">
          <label className="form-label" htmlFor="hotel-q">
            {t('common.search')}
          </label>
          <input
            id="hotel-q"
            className="form-control"
            value={filters.q}
            onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
            placeholder={t('hotels.searchPlaceholder')}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="hotel-dest">
            {t('home.location')}
          </label>
          <select
            id="hotel-dest"
            className="form-control"
            value={filters.destination}
            onChange={(e) => setFilters((p) => ({ ...p, destination: e.target.value }))}
          >
            <option value="">{t('hotels.allDestinations')}</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="hotel-stars">
            {t('hotels.starRatingLabel')}
          </label>
          <select
            id="hotel-stars"
            className="form-control"
            value={filters.stars}
            onChange={(e) => setFilters((p) => ({ ...p, stars: e.target.value }))}
          >
            <option value="">{t('hotels.allStars')}</option>
            <option value="5">5★</option>
            <option value="4">{t('hotels.starsPlus', { stars: 4 })}</option>
            <option value="3">{t('hotels.starsPlus', { stars: 3 })}</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="hotel-max">
            Max ETB
          </label>
          <input
            id="hotel-max"
            type="number"
            min="0"
            className="form-control"
            value={filters.max}
            onChange={(e) => setFilters((p) => ({ ...p, max: e.target.value }))}
            placeholder="8000"
          />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="btn btn-primary">
            {t('common.search')}
          </button>
          <button type="button" onClick={handleReset} className="btn btn-outline">
            {t('common.reset')}
          </button>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <Loader text={t('hotels.loading')} />
      ) : hotels.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('hotels.noMatch')}</h3>
            <button type="button" onClick={handleReset} className="btn btn-primary">
              {t('common.reset')}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-3">
          {hotels.map((h) => (
            <article key={h.id} className="card card-hover">
              <div className="card-media card-media-lg">
                <img
                  src={getTourismImage(h.image_url, h.id)}
                  alt={h.name}
                  onError={handleImageFallback(h.id)}
                  loading="lazy"
                />
                <div className="card-media-badges">
                  <span className="glass-badge">{h.destination_name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="badge badge-teal">{'★'.repeat(h.star_rating)}</span>
                    <WishlistButton itemType="hotel" itemId={h.id} />
                  </div>
                </div>
              </div>

              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase' }}>
                  {h.destination_region || h.address}
                </span>
                <h3 style={{ margin: '4px 0 6px', color: 'var(--navy)' }}>{h.name}</h3>
                <p className="line-clamp-2" style={{ margin: 0, color: 'var(--muted)', fontSize: '0.88rem' }}>
                  {h.description}
                </p>

                {h.amenities && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '12px 0' }}>
                    {h.amenities
                      .split(',')
                      .slice(0, 3)
                      .map((tag) => (
                        <span key={tag.trim()} className="badge badge-completed">
                          {tag.trim()}
                        </span>
                      ))}
                  </div>
                )}

                <div className="card-footer-row">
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
      )}
    </div>
  );
}
