import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { transportApi } from '../api/transportApi';
import { packageApi } from '../api/packageApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

function tomorrowDate() {
  return new Date(Date.now() + 86400000).toISOString().slice(0, 10);
}

export default function Transport() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [routes, setRoutes] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [filters, setFilters] = useState({ q: '', destination: '', vehicle_type: '', max: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeRouteId, setActiveRouteId] = useState(null);
  const [travelDate, setTravelDate] = useState(() => tomorrowDate());
  const [passengers, setPassengers] = useState(1);
  const [pickupLocation, setPickupLocation] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookError, setBookError] = useState('');

  const loadRoutes = async (active = filters) => {
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(
        Object.entries(active).filter(([, v]) => String(v).trim() !== '')
      );
      const [routeList, destList] = await Promise.all([
        transportApi.getRoutes(clean),
        destinations.length ? Promise.resolve(destinations) : packageApi.getDestinations(),
      ]);
      setRoutes(routeList);
      if (!destinations.length) setDestinations(destList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transport routes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoutes({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadRoutes(filters);
  };

  const handleReset = () => {
    const empty = { q: '', destination: '', vehicle_type: '', max: '' };
    setFilters(empty);
    loadRoutes(empty);
  };

  const handleBookTransfer = async (e, route) => {
    e.preventDefault();
    setBookError('');

    if (!user) {
      navigate('/login');
      return;
    }

    if (user.role !== 'tourist') {
      setBookError('Only tourist accounts can book transport transfers.');
      return;
    }

    setBookingLoading(true);
    try {
      await transportApi.createBooking({
        route_id: route.id,
        travel_date: travelDate,
        passengers: Number(passengers),
        pickup_location: pickupLocation.trim() || undefined,
      });
      navigate('/my-bookings?tab=transport');
    } catch (err) {
      setBookError(err.response?.data?.message || 'Transfer reservation failed');
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="container page">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('transport.title')}</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>{t('transport.subtitle')}</p>
      </div>

      <form
        onSubmit={handleFilterSubmit}
        className="filter-bar"
        style={{ marginBottom: 28, gridTemplateColumns: '1.5fr 1.1fr 1.1fr 0.8fr auto' }}
      >
        <div className="form-group">
          <label className="form-label" htmlFor="tr-q">
            {t('common.search')}
          </label>
          <input
            id="tr-q"
            className="form-control"
            value={filters.q}
            onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
            placeholder={t('transport.searchPlaceholder')}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tr-dest">
            {t('home.location')}
          </label>
          <select
            id="tr-dest"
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
          <label className="form-label" htmlFor="tr-veh">
            Vehicle
          </label>
          <select
            id="tr-veh"
            className="form-control"
            value={filters.vehicle_type}
            onChange={(e) => setFilters((p) => ({ ...p, vehicle_type: e.target.value }))}
          >
            <option value="">{t('transport.allVehicles')}</option>
            <option value="4x4 Land Cruiser">4x4 Land Cruiser</option>
            <option value="Tourist Minibus">Tourist Minibus</option>
            <option value="Luxury Coach">Luxury Coach</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="tr-max">
            Max ETB
          </label>
          <input
            id="tr-max"
            type="number"
            min="0"
            className="form-control"
            value={filters.max}
            onChange={(e) => setFilters((p) => ({ ...p, max: e.target.value }))}
            placeholder="7000"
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
        <Loader text={t('transport.loading')} />
      ) : routes.length === 0 ? (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('transport.noMatch')}</h3>
            <button type="button" onClick={handleReset} className="btn btn-primary">
              {t('common.reset')}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-2">
          {routes.map((r) => {
            const isOpen = activeRouteId === r.id;
            return (
              <article key={r.id} className="card card-hover">
                <div className="card-media card-media-lg">
                  <img
                    src={getTourismImage(r.image_url, r.id)}
                    alt={r.title}
                    onError={handleImageFallback(r.id)}
                    loading="lazy"
                  />
                  <div className="card-media-badges">
                    <span className="glass-badge">{r.vehicle_type}</span>
                    <span className="badge badge-teal">{r.destination_name}</span>
                  </div>
                </div>

                <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--teal)' }}>
                    {r.origin} &rarr; {r.dropoff}
                  </div>
                  <h3 style={{ margin: '4px 0 6px', color: 'var(--navy)' }}>{r.title}</h3>
                  <p className="line-clamp-2" style={{ margin: 0, color: 'var(--muted)', fontSize: '0.88rem' }}>
                    {r.description}
                  </p>

                  <div className="meta-row">
                    <span>{r.departure_time || 'Daily'}</span>
                    <span>&bull; {t('transport.capacityLabel', { count: r.capacity })}</span>
                  </div>

                  <div className="card-footer-row">
                    <div>
                      <span className="price-tag">{formatMoney(r.price)}</span>
                      <span className="price-unit"> {t('transport.perSeat')}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setBookError('');
                        setActiveRouteId(isOpen ? null : r.id);
                        setPassengers(1);
                      }}
                    >
                      {isOpen ? t('transport.closeForm') : t('transport.bookTransfer')}
                    </button>
                  </div>

                  {isOpen && (
                    <form
                      onSubmit={(e) => handleBookTransfer(e, r)}
                      className="inline-panel"
                      style={{ marginTop: 14 }}
                    >
                      {bookError && <div className="alert alert-error">{bookError}</div>}

                      <div className="grid grid-2" style={{ gap: 10 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor={`tr-date-${r.id}`}>
                            {t('transport.travelDate')}
                          </label>
                          <input
                            id={`tr-date-${r.id}`}
                            type="date"
                            min={tomorrowDate()}
                            className="form-control"
                            value={travelDate}
                            onChange={(e) => setTravelDate(e.target.value)}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor={`tr-pax-${r.id}`}>
                            {t('transport.passengers')}
                          </label>
                          <input
                            id={`tr-pax-${r.id}`}
                            type="number"
                            min={1}
                            max={r.capacity}
                            className="form-control"
                            value={passengers}
                            onChange={(e) => setPassengers(Math.max(1, Number(e.target.value)))}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor={`tr-pickup-${r.id}`}>
                          {t('transport.pickupLocation')}
                        </label>
                        <input
                          id={`tr-pickup-${r.id}`}
                          className="form-control"
                          value={pickupLocation}
                          onChange={(e) => setPickupLocation(e.target.value)}
                          placeholder={t('transport.pickupPlaceholder')}
                        />
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 10,
                        }}
                      >
                        <strong>
                          {t('packageDetails.totalEstimate')}:{' '}
                          <span style={{ color: 'var(--teal)' }}>
                            {formatMoney(Number(r.price) * Number(passengers || 1))}
                          </span>
                        </strong>
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={bookingLoading}
                        >
                          {!user
                            ? t('packageDetails.loginToBook')
                            : bookingLoading
                            ? t('transport.reserving')
                            : t('transport.confirmBooking')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
