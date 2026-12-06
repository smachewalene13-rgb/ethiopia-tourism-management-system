import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { packageApi } from '../api/packageApi';
import { bookingApi } from '../api/bookingApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';
import { formatDate, formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

export default function PackageDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, tStatus } = useLanguage();

  const [pkg, setPkg] = useState(null);
  const [selectedScheduleId, setSelectedScheduleId] = useState(null);
  const [guests, setGuests] = useState(1);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState('');
  const [bookError, setBookError] = useState('');

  const [canReview, setCanReview] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  const loadPackage = () => {
    setLoading(true);
    setError('');
    packageApi
      .getPackageById(id)
      .then((data) => {
        setPkg(data);
        const today = new Date().toISOString().slice(0, 10);
        const firstBookable = (data.schedules || []).find(
          (s) => String(s.start_date).slice(0, 10) > today && s.available_seats > 0
        );
        setSelectedScheduleId(firstBookable ? firstBookable.id : null);
      })
      .catch((err) => setError(err.response?.data?.message || 'Tour package not found'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPackage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (user?.role !== 'tourist') {
      setCanReview(false);
      return;
    }
    bookingApi
      .getMyBookings()
      .then((list) => {
        const today = new Date().toISOString().slice(0, 10);
        const eligible = list.some(
          (b) =>
            Number(b.package_id) === Number(id) &&
            !b.has_reviewed &&
            (b.status === 'completed' ||
              (b.status === 'confirmed' && String(b.end_date).slice(0, 10) < today))
        );
        setCanReview(eligible);
      })
      .catch(() => setCanReview(false));
  }, [id, user]);

  const selectedSchedule = useMemo(() => {
    if (!pkg?.schedules) return null;
    return pkg.schedules.find((s) => s.id === selectedScheduleId) || null;
  }, [pkg, selectedScheduleId]);

  const isBookableSchedule = (sched) => {
    const today = new Date().toISOString().slice(0, 10);
    return String(sched.start_date).slice(0, 10) > today && sched.available_seats > 0;
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setBookError('');

    if (!user) {
      navigate('/login');
      return;
    }

    if (user.role !== 'tourist') {
      setBookError(t('packageDetails.onlyTourists'));
      return;
    }

    if (!selectedSchedule) {
      setBookError(t('packageDetails.selectSchedule'));
      return;
    }

    setBookingLoading(true);
    try {
      await bookingApi.create({ schedule_id: selectedSchedule.id, guests: Number(guests) });
      navigate('/my-bookings');
    } catch (err) {
      setBookError(err.response?.data?.message || 'Booking failed. Please try again.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    setReviewLoading(true);
    try {
      await bookingApi.createReview({
        package_id: Number(id),
        rating: Number(rating),
        comment: comment.trim(),
      });
      setComment('');
      setRating(5);
      setCanReview(false);
      setReviewSuccess('Thank you! Your review has been published.');
      loadPackage();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Could not submit review.');
    } finally {
      setReviewLoading(false);
    }
  };

  if (loading) return <Loader text={t('packageDetails.loading')} />;

  if (error || !pkg) {
    return (
      <div className="container page">
        <div className="alert alert-error">{error || 'Tour package not found'}</div>
        <Link to="/" className="btn btn-outline">
          {t('packageDetails.backToTours')}
        </Link>
      </div>
    );
  }

  const maxGuests = selectedSchedule ? Math.max(1, selectedSchedule.available_seats) : 1;
  const estimatedTotal = Number(pkg.price) * Number(guests || 1);

  return (
    <div className="container page">
      <div style={{ marginBottom: 16 }}>
        <Link to="/" style={{ color: 'var(--teal)', fontWeight: 600, fontSize: '0.92rem' }}>
          {t('packageDetails.backToTours')}
        </Link>
      </div>

      <div className="detail-layout">
        <div>
          <img
            src={getTourismImage(pkg.destination_image, pkg.id)}
            alt={pkg.title}
            className="detail-hero-img"
            onError={handleImageFallback(pkg.id)}
          />

          <div style={{ marginTop: 22 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <span className="badge badge-teal">
                {pkg.destination_name}, {pkg.destination_country}
              </span>
              {pkg.destination_region && (
                <span className="badge badge-completed">{pkg.destination_region}</span>
              )}
              <span className="star-rating" style={{ fontSize: '0.92rem' }}>
                ★ {Number(pkg.avg_rating || 0) > 0 ? pkg.avg_rating : t('home.newRating')}
                {pkg.review_count > 0 && ` (${pkg.review_count})`}
              </span>
            </div>

            <h1 style={{ margin: '10px 0 12px', color: 'var(--navy)' }}>{pkg.title}</h1>
            <p style={{ color: 'var(--text)', fontSize: '1rem', margin: '0 0 12px' }}>
              {pkg.description}
            </p>
            {pkg.destination_description && (
              <p style={{ color: 'var(--muted)', fontSize: '0.93rem', margin: 0 }}>
                <strong>{t('packageDetails.destHighlight')}</strong> {pkg.destination_description}
              </p>
            )}

            <div className="criteria-grid">
              <div className="criteria-box">
                <div className="label">{t('packageDetails.priceGuest')}</div>
                <div className="value">{formatMoney(pkg.price)}</div>
              </div>
              <div className="criteria-box">
                <div className="label">{t('packageDetails.duration')}</div>
                <div className="value">
                  {pkg.duration_days} {t('common.days')}
                </div>
              </div>
              <div className="criteria-box">
                <div className="label">{t('packageDetails.maxGroupSize')}</div>
                <div className="value">
                  {pkg.max_group_size} {t('common.guests')}
                </div>
              </div>
              <div className="criteria-box">
                <div className="label">{t('packageDetails.difficulty')}</div>
                <div className="value">{tStatus(pkg.difficulty || 'easy')}</div>
              </div>
            </div>
          </div>

          {/* Reviews Section */}
          <section style={{ marginTop: 36 }}>
            <h2 style={{ marginBottom: 14, color: 'var(--navy)' }}>
              {t('packageDetails.reviewsTitle', { count: pkg.reviews?.length || 0 })}
            </h2>

            {reviewSuccess && <div className="alert alert-success">{reviewSuccess}</div>}
            {reviewError && <div className="alert alert-error">{reviewError}</div>}

            {canReview && (
              <form onSubmit={handleReviewSubmit} className="card" style={{ marginBottom: 18 }}>
                <div className="card-body">
                  <strong style={{ display: 'block', marginBottom: 10, color: 'var(--navy)' }}>
                    {t('packageDetails.leaveReview')}
                  </strong>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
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
                    <textarea
                      rows={3}
                      className="form-control"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t('packageDetails.reviewPlaceholder')}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={reviewLoading}>
                    {reviewLoading ? t('packageDetails.publishing') : t('packageDetails.submitReview')}
                  </button>
                </div>
              </form>
            )}

            {!pkg.reviews || pkg.reviews.length === 0 ? (
              <div className="card">
                <div className="card-body" style={{ color: 'var(--muted)' }}>
                  {t('packageDetails.noReviews')}
                </div>
              </div>
            ) : (
              <div className="grid">
                {pkg.reviews.map((rev) => (
                  <div key={rev.id} className="card">
                    <div className="card-body">
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 8,
                        }}
                      >
                        <strong style={{ color: 'var(--navy)' }}>{rev.reviewer_name}</strong>
                        <span className="star-rating">
                          {'★'.repeat(rev.rating)}
                          {'☆'.repeat(5 - rev.rating)}
                        </span>
                      </div>
                      <p style={{ margin: '0 0 6px', color: 'var(--text)' }}>{rev.comment}</p>
                      <small style={{ color: 'var(--muted)' }}>{formatDate(rev.created_at)}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Booking & Schedules Panel */}
        <aside className="card" style={{ position: 'sticky', top: 84 }}>
          <div className="card-body">
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('packageDetails.reserveTitle')}</h3>
            <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '0.88rem' }}>
              {t('packageDetails.reserveDesc')}
            </p>

            {bookError && <div className="alert alert-error">{bookError}</div>}

            <form onSubmit={handleBook}>
              <div className="form-group">
                <span className="form-label">{t('packageDetails.availableSchedules')}</span>
                {!pkg.schedules || pkg.schedules.length === 0 ? (
                  <div className="alert alert-error" style={{ marginBottom: 0 }}>
                    {t('packageDetails.noSchedules')}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {pkg.schedules.map((sched) => {
                      const bookable = isBookableSchedule(sched);
                      const isSelected = selectedScheduleId === sched.id;
                      return (
                        <label
                          key={sched.id}
                          className={`schedule-option ${isSelected ? 'selected' : ''} ${
                            !bookable ? 'disabled' : ''
                          }`}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontWeight: 700, color: 'var(--navy)', fontSize: '0.9rem' }}>
                              <input
                                type="radio"
                                name="schedule"
                                checked={isSelected}
                                disabled={!bookable}
                                onChange={() => {
                                  setSelectedScheduleId(sched.id);
                                  if (guests > sched.available_seats) {
                                    setGuests(Math.max(1, sched.available_seats));
                                  }
                                }}
                                style={{ marginRight: 8 }}
                              />
                              {formatDate(sched.start_date)} &rarr; {formatDate(sched.end_date)}
                            </span>
                            <span
                              className={`badge ${
                                bookable ? 'badge-confirmed' : 'badge-cancelled'
                              }`}
                            >
                              {sched.available_seats > 0
                                ? `${sched.available_seats} ${t('common.seats')}`
                                : t('packageDetails.soldOut')}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: 4 }}>
                            {t('packageDetails.guideLabel')}{' '}
                            {sched.guide_name || t('packageDetails.toBeAssigned')}
                            {sched.guide_languages ? ` (${sched.guide_languages})` : ''}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="booking-guests">
                  {t('packageDetails.guestsLabel')}
                </label>
                <input
                  id="booking-guests"
                  type="number"
                  min={1}
                  max={maxGuests}
                  className="form-control"
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))}
                  disabled={!selectedSchedule}
                  required
                />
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
                <span style={{ color: 'var(--muted)', fontWeight: 600 }}>
                  {t('packageDetails.totalEstimate')}
                </span>
                <span className="price-tag">{formatMoney(estimatedTotal)}</span>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={bookingLoading || !selectedSchedule}
              >
                {!user
                  ? t('packageDetails.loginToBook')
                  : bookingLoading
                  ? t('packageDetails.reserving')
                  : t('packageDetails.bookNow')}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
