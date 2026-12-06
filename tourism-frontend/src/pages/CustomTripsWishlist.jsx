import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { customTripApi } from '../api/customTripApi';
import { packageApi } from '../api/packageApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useWishlist } from '../context/WishlistContext';
import Loader from '../components/Loader';
import { formatDate, formatMoney, getTourismImage, handleImageFallback } from '../utils/media';

function nextWeekDate() {
  return new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
}

const INTEREST_OPTIONS = [
  'Cultural Heritage',
  'Highland Trekking',
  'Wildlife & Nature',
  'Photography',
  'Coffee & Gastronomy',
];

export default function CustomTripsWishlist() {
  const { user } = useAuth();
  const { t, tStatus } = useLanguage();
  const wishlist = useWishlist();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState(() =>
    searchParams.get('tab') === 'wishlist' ? 'wishlist' : 'request'
  );
  const [destinations, setDestinations] = useState([]);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({
    destination_id: '',
    title: '',
    preferred_start: nextWeekDate(),
    duration_days: 5,
    guests: 4,
    budget_etb: 45000,
    interests: ['Cultural Heritage'],
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const destList = await packageApi.getDestinations();
      setDestinations(destList);
      setForm((f) => (f.destination_id ? f : { ...f, destination_id: destList[0]?.id || '' }));

      if (user?.role === 'tourist') {
        const [wishData, reqList] = await Promise.all([
          customTripApi.getMyWishlist(),
          customTripApi.getMyCustomRequests(),
        ]);
        setWishlistItems(wishData.items || []);
        setRequests(reqList || []);
      } else {
        setWishlistItems([]);
        setRequests([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load custom trips and wishlist');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab(searchParams.get('tab') === 'wishlist' ? 'wishlist' : 'request');
  }, [searchParams]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const toggleInterest = (tag) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(tag)
        ? prev.interests.filter((x) => x !== tag)
        : [...prev.interests, tag],
    }));
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await customTripApi.createCustomRequest({
        destination_id: form.destination_id ? Number(form.destination_id) : null,
        title: form.title,
        preferred_start: form.preferred_start,
        duration_days: Number(form.duration_days),
        guests: Number(form.guests),
        budget_etb: Number(form.budget_etb),
        interests: form.interests.join(', '),
        notes: form.notes,
      });
      setNotice(t('customTrips.requestSubmitted'));
      setForm((f) => ({ ...f, title: '', notes: '' }));
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit custom tour request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveFavorite = async (itemType, itemId) => {
    setError('');
    setBusyId(`${itemType}-${itemId}`);
    try {
      await wishlist?.toggleSave(itemType, itemId);
      setWishlistItems((prev) =>
        prev.filter((item) => !(item.item_type === itemType && item.item_id === itemId))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove favorite');
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (reqId, action) => {
    setError('');
    setNotice('');
    setBusyId(`dec-${reqId}`);
    try {
      await customTripApi.decideCustomRequest(reqId, action);
      setNotice(
        action === 'accepted' ? t('customTrips.quoteAccepted') : t('customTrips.quoteDeclined')
      );
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update request');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Loader text={t('common.loading')} />;

  return (
    <div className="container page">
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('customTrips.pageTitle')}</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>{t('customTrips.pageSub')}</p>
      </div>

      <div className="pill-row" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`pill-btn ${tab === 'request' ? 'active' : ''}`}
          onClick={() => {
            setTab('request');
            setSearchParams({});
          }}
        >
          {t('customTrips.customTab', { count: requests.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${tab === 'wishlist' ? 'active' : ''}`}
          onClick={() => {
            setTab('wishlist');
            setSearchParams({ tab: 'wishlist' });
          }}
        >
          {t('customTrips.wishlistTab', { count: wishlistItems.length })}
        </button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {tab === 'request' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <form className="card" onSubmit={handleSubmitRequest}>
            <div className="card-body">
              <h2 style={{ margin: '0 0 14px', fontSize: '1.22rem', color: 'var(--navy)' }}>
                {t('customTrips.formTitle')}
              </h2>

              <div className="filter-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="ct-title">
                    {t('customTrips.tripTitle')}
                  </label>
                  <input
                    id="ct-title"
                    className="form-control"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder={t('customTrips.tripTitlePlaceholder')}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ct-dest">
                    {t('customTrips.destinationLabel')}
                  </label>
                  <select
                    id="ct-dest"
                    className="form-control"
                    value={form.destination_id}
                    onChange={(e) => setForm((f) => ({ ...f, destination_id: e.target.value }))}
                  >
                    <option value="">{t('customTrips.flexibleDest')}</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ct-start">
                    {t('customTrips.preferredStart')}
                  </label>
                  <input
                    id="ct-start"
                    type="date"
                    className="form-control"
                    value={form.preferred_start}
                    onChange={(e) => setForm((f) => ({ ...f, preferred_start: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ct-days">
                    {t('customTrips.durationDays')}
                  </label>
                  <input
                    id="ct-days"
                    type="number"
                    min="1"
                    max="60"
                    className="form-control"
                    value={form.duration_days}
                    onChange={(e) => setForm((f) => ({ ...f, duration_days: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ct-guests">
                    {t('common.guests')}
                  </label>
                  <input
                    id="ct-guests"
                    type="number"
                    min="1"
                    max="100"
                    className="form-control"
                    value={form.guests}
                    onChange={(e) => setForm((f) => ({ ...f, guests: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="ct-budget">
                    {t('customTrips.budgetLabel')}
                  </label>
                  <input
                    id="ct-budget"
                    type="number"
                    min="0"
                    step="100"
                    className="form-control"
                    value={form.budget_etb}
                    onChange={(e) => setForm((f) => ({ ...f, budget_etb: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">{t('customTrips.interestsLabel')}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {INTEREST_OPTIONS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`pill-btn ${form.interests.includes(tag) ? 'active' : ''}`}
                      onClick={() => toggleInterest(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="ct-notes">
                  {t('customTrips.notesLabel')}
                </label>
                <textarea
                  id="ct-notes"
                  rows={3}
                  className="form-control"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder={t('customTrips.notesPlaceholder')}
                />
              </div>

              {user && user.role !== 'tourist' ? (
                <div className="alert alert-error">{t('customTrips.touristOnlyNotice')}</div>
              ) : (
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {!user
                    ? t('customTrips.loginToSubmit')
                    : submitting
                    ? t('customTrips.submittingBtn')
                    : t('customTrips.submitBtn')}
                </button>
              )}
            </div>
          </form>

          {user?.role === 'tourist' && (
            <section>
              <h2 style={{ margin: '0 0 14px', color: 'var(--navy)' }}>
                {t('customTrips.myRequestsHeading')}
              </h2>
              {requests.length === 0 ? (
                <div className="card">
                  <div className="card-body" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                    {t('customTrips.noRequestsYet')}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 16 }}>
                  {requests.map((req) => (
                    <article key={req.id} className="card">
                      <div className="card-body">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            flexWrap: 'wrap',
                            gap: 12,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--teal)' }}>
                              {req.destination_name || t('customTrips.flexibleDest')} &bull; #{req.id}
                            </div>
                            <h3 style={{ margin: '4px 0', color: 'var(--navy)' }}>{req.title}</h3>
                            <div className="meta-row" style={{ margin: '6px 0 0' }}>
                              <span>{formatDate(req.preferred_start)}</span>
                              <span>
                                &bull; {req.duration_days} {t('common.days')}
                              </span>
                              <span>
                                &bull; {req.guests} {t('common.guests')}
                              </span>
                              <span>
                                &bull; {t('customTrips.targetBudget')}: {formatMoney(req.budget_etb)}
                              </span>
                            </div>
                            {req.interests && (
                              <div style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: 6 }}>
                                {req.interests}
                              </div>
                            )}
                          </div>

                          <div style={{ textAlign: 'right' }}>
                            <span className={`badge badge-${req.status === 'quoted' ? 'pending' : req.status === 'accepted' ? 'confirmed' : req.status === 'declined' ? 'cancelled' : 'teal'}`}>
                              {tStatus(req.status)}
                            </span>
                            {req.admin_quote_etb && (
                              <div className="price-tag" style={{ marginTop: 6 }}>
                                {formatMoney(req.admin_quote_etb)}
                              </div>
                            )}
                          </div>
                        </div>

                        {req.admin_response && (
                          <div className="inline-panel" style={{ marginTop: 12 }}>
                            <strong>{t('customTrips.adminReplyLabel')}:</strong> {req.admin_response}
                          </div>
                        )}

                        {req.status === 'quoted' && (
                          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === `dec-${req.id}`}
                              onClick={() => handleDecision(req.id, 'accepted')}
                            >
                              {t('customTrips.acceptQuoteBtn')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                              disabled={busyId === `dec-${req.id}`}
                              onClick={() => handleDecision(req.id, 'declined')}
                            >
                              {t('customTrips.declineQuoteBtn')}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        !user ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('customTrips.loginWishlistTitle')}</h3>
              <Link to="/login" className="btn btn-primary">
                {t('nav.signIn')}
              </Link>
            </div>
          </div>
        ) : wishlistItems.length === 0 ? (
          <div className="card">
            <div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('customTrips.emptyWishlistTitle')}</h3>
              <p style={{ color: 'var(--muted)' }}>{t('customTrips.emptyWishlistSub')}</p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Link to="/#packages" className="btn btn-primary">
                  {t('nav.tours')}
                </Link>
                <Link to="/hotels" className="btn btn-outline">
                  {t('nav.hotels')}
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-3">
            {wishlistItems.map((item) => {
              const targetUrl =
                item.item_type === 'hotel' ? `/hotels/${item.item_id}` : `/packages/${item.item_id}`;
              return (
                <article key={`${item.item_type}-${item.item_id}`} className="card card-hover">
                  <div className="card-media">
                    <img
                      src={getTourismImage(item.image_url, item.item_id)}
                      alt={item.title}
                      onError={handleImageFallback(item.item_id)}
                    />
                    <div className="card-media-badges">
                      <span className="glass-badge">
                        {item.destination_name}, {item.destination_country}
                      </span>
                      <span className="badge badge-teal">
                        {item.item_type === 'hotel' ? t('nav.hotels') : t('nav.tours')}
                      </span>
                    </div>
                  </div>
                  <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <h3 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{item.title}</h3>
                    <p className="line-clamp-2" style={{ margin: 0, color: 'var(--muted)', fontSize: '0.88rem' }}>
                      {item.description}
                    </p>
                    <div className="card-footer-row" style={{ marginTop: 'auto', paddingTop: 14 }}>
                      <span className="price-tag">{formatMoney(item.price)}</span>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Link to={targetUrl} className="btn btn-primary btn-sm">
                          {t('home.viewDetails')}
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: 'var(--danger)', borderColor: '#fecaca' }}
                          disabled={busyId === `${item.item_type}-${item.item_id}`}
                          onClick={() => handleRemoveFavorite(item.item_type, item.item_id)}
                        >
                          ♥
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
