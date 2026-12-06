import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { packageApi } from '../api/packageApi';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { getTourismImage, handleImageFallback } from '../utils/media';

export default function Destinations() {
  const { t } = useLanguage();
  const [destinations, setDestinations] = useState([]);
  const [selectedRegion, setSelectedRegion] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    packageApi
      .getDestinations()
      .then((data) => setDestinations(data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load destinations'))
      .finally(() => setLoading(false));
  }, []);

  const regions = useMemo(() => {
    const unique = new Set(destinations.map((d) => d.region).filter(Boolean));
    return Array.from(unique);
  }, [destinations]);

  const filtered = useMemo(() => {
    return destinations.filter((d) => {
      const matchesRegion = !selectedRegion || d.region === selectedRegion;
      const term = search.trim().toLowerCase();
      const matchesSearch =
        !term ||
        d.name.toLowerCase().includes(term) ||
        d.country.toLowerCase().includes(term) ||
        (d.description || '').toLowerCase().includes(term);
      return matchesRegion && matchesSearch;
    });
  }, [destinations, selectedRegion, search]);

  return (
    <div className="container page">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('destinations.title')}</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{t('destinations.subtitle')}</p>
        </div>

        <div style={{ minWidth: 260 }}>
          <input
            type="search"
            className="form-control"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('destinations.filterPlaceholder')}
          />
        </div>
      </div>

      <div className="pill-row">
        <button
          type="button"
          className={`pill-btn ${selectedRegion === '' ? 'active' : ''}`}
          onClick={() => setSelectedRegion('')}
        >
          {t('destinations.allRegions', { count: destinations.length })}
        </button>
        {regions.map((reg) => (
          <button
            key={reg}
            type="button"
            className={`pill-btn ${selectedRegion === reg ? 'active' : ''}`}
            onClick={() => setSelectedRegion(reg)}
          >
            {reg}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <Loader text={t('destinations.loading')} />
      ) : filtered.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('destinations.noMatch')}</h3>
            <p style={{ color: 'var(--muted)' }}>{t('destinations.noMatchDesc')}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSelectedRegion('');
                setSearch('');
              }}
            >
              {t('destinations.resetFilters')}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-3">
          {filtered.map((dest) => (
            <article key={dest.id} className="card card-hover">
              <div className="card-media">
                <img
                  src={getTourismImage(dest.image_url, dest.id)}
                  alt={`${dest.name}, ${dest.country}`}
                  onError={handleImageFallback(dest.id)}
                  loading="lazy"
                />
                <div className="card-media-badges">
                  <span className="glass-badge">{dest.country}</span>
                  {dest.region && <span className="badge badge-teal">{dest.region}</span>}
                </div>
              </div>

              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <h3 style={{ margin: '0 0 8px', color: 'var(--navy)' }}>{dest.name}</h3>
                <p style={{ margin: '0 0 16px', color: 'var(--muted)', fontSize: '0.92rem', flexGrow: 1 }}>
                  {dest.description}
                </p>

                <div className="card-footer-row">
                  <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--teal)' }}>
                    {t('destinations.activePackages', {
                      count: dest.package_count,
                      unit:
                        dest.package_count === 1
                          ? t('destinations.packageSingular')
                          : t('destinations.packagePlural'),
                    })}
                  </span>
                  <Link to={`/?destination=${dest.id}`} className="btn btn-primary btn-sm">
                    {t('destinations.viewTours')}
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
