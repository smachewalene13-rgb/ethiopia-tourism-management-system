import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { hotelApi } from '../api/hotelApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

function addDays(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

export default function HotelDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [hotel, setHotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [checkIn, setCheckIn] = useState(() => addDays(7));
  const [checkOut, setCheckOut] = useState(() => addDays(10));
  const [rooms, setRooms] = useState(1);
  const [guests, setGuests] = useState(2);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookError, setBookError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    hotelApi
      .getHotelById(id)
      .then((data) => setHotel(data))
      .catch((err) => setError(err.response?.data?.message || 'Hotel not found'))
      .finally(() => setLoading(false));
  }, [id]);

  const nights = useMemo(() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round((end - start) / 86400000);
    return Number.isFinite(diff) && diff > 0 ? diff : 0;
  }, [checkIn, checkOut]);

  const estimatedTotal = hotel ? Number(hotel.price_per_night) * nights * Number(rooms || 1) : 0;

  const handleBook = async (e) => {
    e.preventDefault();
    setBookError('');

    if (!user) {
      navigate('/login');
      return;
    }

    if (user.role !== 'tourist') {
      setBookError(t('hotels.onlyTourists'));
      return;
    }

    if (nights <= 0) {
      setBookError(t('hotels.invalidDates'));
      return;
    }

    setBookingLoading(true);
    try {
      await hotelApi.createBooking({
        hotel_id: hotel.id,
        check_in: checkIn,
        check_out: checkOut,
        rooms: Number(rooms),
        guests: Number(guests),
      });
      navigate('/my-bookings?tab=hotels');
    } catch (err) {
      setBookError(err.response?.data?.message || 'Hotel reservation failed');
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) return <Loader text={t('hotels.loading')} />;

  if (error || !hotel) {
    return (
      <div className="container page">
        <div className="alert alert-error">{error || 'Hotel not found'}</div>
        <Link to="/hotels" className="btn btn-outline">
          {t('hotels.backToHotels')}
        </Link>
      </div>
    );
  }

  const amenitiesList = (hotel.amenities || '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);

  return (
    <div className="container page">
      <div style={{ marginBottom: 16 }}>
        <Link to="/hotels" style={{ color: 'var(--teal)', fontWeight: 600, fontSize: '0.92rem' }}>
          {t('hotels.backToHotels')}
        </Link>
      </div>

      <div className="detail-layout">
        <div>
          <img
            src={getTourismImage(hotel.image_url, hotel.id)}
            alt={hotel.name}
            className="detail-hero-img"
            onError={handleImageFallback(hotel.id)}
          />

          <div style={{ marginTop: 22 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <span className="badge badge-teal">
                {hotel.destination_name}, {hotel.destination_country}
              </span>
              {hotel.destination_region && (
                <span className="badge badge-completed">{hotel.destination_region}</span>
              )}
              <span className="star-rating">{'★'.repeat(hotel.star_rating)}</span>
            </div>

            <h1 style={{ margin: '10px 0 10px', color: 'var(--navy)' }}>{hotel.name}</h1>
            <p style={{ color: 'var(--text)', fontSize: '1rem', margin: '0 0 12px' }}>
              {hotel.description}
            </p>

            <div className="criteria-grid">
              <div className="criteria-box">
                <div className="label">{t('hotels.nightlyRateLabel')}</div>
                <div className="value">{formatMoney(hotel.price_per_night)}</div>
              </div>
              <div className="criteria-box">
                <div className="label">{t('hotels.starRatingLabel')}</div>
                <div className="value">{hotel.star_rating} / 5 ★</div>
              </div>
              <div className="criteria-box">
                <div className="label">{t('hotels.totalRoomsLabel')}</div>
                <div className="value">{hotel.total_rooms}</div>
              </div>
              <div className="criteria-box">
                <div className="label">{t('hotels.addressLabel')}</div>
                <div className="value" style={{ fontSize: '0.9rem' }}>
                  {hotel.address || hotel.destination_name}
                </div>
              </div>
            </div>

            {amenitiesList.length > 0 && (
              <div className="card" style={{ marginTop: 20 }}>
                <div className="card-body">
                  <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('hotels.amenitiesTitle')}</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {amenitiesList.map((item) => (
                      <span key={item} className="badge badge-teal" style={{ fontSize: '0.84rem', padding: '6px 12px' }}>
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Stay Booking Panel */}
        <aside className="card" style={{ position: 'sticky', top: 84 }}>
          <div className="card-body">
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('hotels.reserveTitle')}</h3>
            <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '0.88rem' }}>
              {t('hotels.reserveDesc')}
            </p>

            {bookError && <div className="alert alert-error">{bookError}</div>}

            <form onSubmit={handleBook}>
              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-in">
                    {t('hotels.checkIn')}
                  </label>
                  <input
                    id="hotel-in"
                    type="date"
                    min={addDays(0)}
                    className="form-control"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-out">
                    {t('hotels.checkOut')}
                  </label>
                  <input
                    id="hotel-out"
                    type="date"
                    min={checkIn}
                    className="form-control"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-rooms">
                    {t('hotels.roomsCount')}
                  </label>
                  <input
                    id="hotel-rooms"
                    type="number"
                    min={1}
                    max={hotel.total_rooms}
                    className="form-control"
                    value={rooms}
                    onChange={(e) => setRooms(Math.max(1, Number(e.target.value)))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-guests">
                    {t('hotels.guestsCount')}
                  </label>
                  <input
                    id="hotel-guests"
                    type="number"
                    min={1}
                    className="form-control"
                    value={guests}
                    onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))}
                    required
                  />
                </div>
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ color: 'var(--muted)', fontWeight: 600, fontSize: '0.88rem' }}>
                    {t('packageDetails.totalEstimate')}
                  </div>
                  <small style={{ color: 'var(--muted)' }}>
                    {t('hotels.nightsSummary', { nights, rooms })}
                  </small>
                </div>
                <span className="price-tag">{formatMoney(estimatedTotal)}</span>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={bookingLoading || nights <= 0}
              >
                {!user
                  ? t('hotels.loginToBook')
                  : bookingLoading
                  ? t('hotels.reservingBtn')
                  : t('hotels.reserveBtn')}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
