import { useEffect, useState } from 'react';
import { adminApi } from '../../api/adminApi';
import { packageApi } from '../../api/packageApi';
import { hotelApi } from '../../api/hotelApi';
import { transportApi } from '../../api/transportApi';
import { useLanguage } from '../../context/LanguageContext';
import AdminTabs from '../../components/AdminTabs';
import Loader from '../../components/Loader';
import { formatDate, formatMoney, getTourismImage, handleImageFallback } from '../../utils/media';

const EMPTY_DEST = { name: '', country: 'Ethiopia', region: '', description: '', image_url: '' };
const EMPTY_PKG = {
  destination_id: '',
  title: '',
  description: '',
  price: '',
  duration_days: 3,
  max_group_size: 14,
  difficulty: 'easy',
  is_active: true,
};
const EMPTY_SCHED = {
  package_id: '',
  guide_id: '',
  start_date: '',
  end_date: '',
  available_seats: 12,
};
const EMPTY_HOTEL = {
  destination_id: '',
  name: '',
  description: '',
  address: '',
  star_rating: 4,
  price_per_night: '',
  total_rooms: 10,
  amenities: '',
  image_url: '',
  is_active: true,
};
const EMPTY_ROUTE = {
  destination_id: '',
  title: '',
  vehicle_type: '4x4 Land Cruiser',
  origin: '',
  dropoff: '',
  price: '',
  capacity: 6,
  departure_time: '07:30 AM',
  description: '',
  image_url: '',
  is_active: true,
};

export default function ManagePackages() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('packages');
  const [destinations, setDestinations] = useState([]);
  const [packages, setPackages] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [destForm, setDestForm] = useState(EMPTY_DEST);
  const [editingDestId, setEditingDestId] = useState(null);

  const [pkgForm, setPkgForm] = useState(EMPTY_PKG);
  const [editingPkgId, setEditingPkgId] = useState(null);

  const [schedForm, setSchedForm] = useState(EMPTY_SCHED);
  const [editingSchedId, setEditingSchedId] = useState(null);

  const [hotelForm, setHotelForm] = useState(EMPTY_HOTEL);
  const [editingHotelId, setEditingHotelId] = useState(null);

  const [routeForm, setRouteForm] = useState(EMPTY_ROUTE);
  const [editingRouteId, setEditingRouteId] = useState(null);

  const [confirmDelete, setConfirmDelete] = useState(null); // { type, id }
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [dests, pkgs, scheds, hotelList, routeList, guideList] = await Promise.all([
        packageApi.getDestinations(),
        packageApi.getPackages({ includeInactive: 'true' }),
        packageApi.getSchedules(),
        hotelApi.getHotels({ includeInactive: 'true' }),
        transportApi.getRoutes({ includeInactive: 'true' }),
        adminApi.getGuides(),
      ]);
      setDestinations(dests);
      setPackages(pkgs);
      setSchedules(scheds);
      setHotels(hotelList);
      setRoutes(routeList);
      setGuides(guideList);
      setPkgForm((p) => (p.destination_id ? p : { ...p, destination_id: dests[0]?.id || '' }));
      setSchedForm((s) => (s.package_id ? s : { ...s, package_id: pkgs[0]?.id || '' }));
      setHotelForm((h) => (h.destination_id ? h : { ...h, destination_id: dests[0]?.id || '' }));
      setRouteForm((r) => (r.destination_id ? r : { ...r, destination_id: dests[0]?.id || '' }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load catalog data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveDestination = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      if (editingDestId) {
        await adminApi.updateDestination(editingDestId, destForm);
        setNotice('Destination updated.');
      } else {
        await adminApi.createDestination(destForm);
        setNotice('New Ethiopian destination added.');
      }
      setDestForm(EMPTY_DEST);
      setEditingDestId(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save destination');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        ...pkgForm,
        destination_id: Number(pkgForm.destination_id),
        price: Number(pkgForm.price),
        duration_days: Number(pkgForm.duration_days),
        max_group_size: Number(pkgForm.max_group_size),
      };
      if (editingPkgId) {
        await adminApi.updatePackage(editingPkgId, payload);
        setNotice('Tour package updated.');
      } else {
        await adminApi.createPackage(payload);
        setNotice('New tour package created.');
      }
      setPkgForm({ ...EMPTY_PKG, destination_id: destinations[0]?.id || '' });
      setEditingPkgId(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save tour package');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        package_id: Number(schedForm.package_id),
        guide_id: schedForm.guide_id ? Number(schedForm.guide_id) : null,
        start_date: schedForm.start_date,
        end_date: schedForm.end_date,
        available_seats: Number(schedForm.available_seats),
      };
      if (editingSchedId) {
        await adminApi.updateSchedule(editingSchedId, payload);
        setNotice('Schedule updated.');
      } else {
        await adminApi.createSchedule(payload);
        setNotice('New schedule created.');
      }
      setSchedForm({ ...EMPTY_SCHED, package_id: packages[0]?.id || '' });
      setEditingSchedId(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      if (confirmDelete.type === 'destination') {
        await adminApi.deleteDestination(confirmDelete.id);
        setNotice('Destination deleted.');
      } else if (confirmDelete.type === 'package') {
        await adminApi.deletePackage(confirmDelete.id);
        setNotice('Tour package deleted.');
      } else if (confirmDelete.type === 'schedule') {
        await adminApi.deleteSchedule(confirmDelete.id);
        setNotice('Schedule deleted.');
      } else if (confirmDelete.type === 'hotel') {
        await hotelApi.deleteHotel(confirmDelete.id);
        setNotice('Hotel deleted.');
      } else if (confirmDelete.type === 'route') {
        await transportApi.deleteRoute(confirmDelete.id);
        setNotice('Transport route deleted.');
      }
      setConfirmDelete(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete item');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHotel = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        ...hotelForm,
        destination_id: Number(hotelForm.destination_id),
        star_rating: Number(hotelForm.star_rating),
        price_per_night: Number(hotelForm.price_per_night),
        total_rooms: Number(hotelForm.total_rooms),
      };
      if (editingHotelId) {
        await hotelApi.updateHotel(editingHotelId, payload);
        setNotice('Hotel updated.');
      } else {
        await hotelApi.createHotel(payload);
        setNotice('New Ethiopian hotel added.');
      }
      setHotelForm({ ...EMPTY_HOTEL, destination_id: destinations[0]?.id || '' });
      setEditingHotelId(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save hotel');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoute = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        ...routeForm,
        destination_id: Number(routeForm.destination_id),
        price: Number(routeForm.price),
        capacity: Number(routeForm.capacity),
      };
      if (editingRouteId) {
        await transportApi.updateRoute(editingRouteId, payload);
        setNotice('Transport route updated.');
      } else {
        await transportApi.createRoute(payload);
        setNotice('New Ethiopian transport route added.');
      }
      setRouteForm({ ...EMPTY_ROUTE, destination_id: destinations[0]?.id || '' });
      setEditingRouteId(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save transport route');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text={t('common.loading')} />;

  return (
    <div className="container page">
      <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('admin.manageTitle')}</h1>
      <p style={{ margin: '0 0 18px', color: 'var(--muted)' }}>{t('admin.manageSub')}</p>

      <AdminTabs />

      {/* Entity Sub-Tabs */}
      <div className="pill-row">
        <button
          type="button"
          className={`pill-btn ${activeTab === 'packages' ? 'active' : ''}`}
          onClick={() => setActiveTab('packages')}
        >
          {t('admin.packagesTab', { count: packages.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'destinations' ? 'active' : ''}`}
          onClick={() => setActiveTab('destinations')}
        >
          {t('admin.destinationsTab', { count: destinations.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'schedules' ? 'active' : ''}`}
          onClick={() => setActiveTab('schedules')}
        >
          {t('admin.schedulesTab', { count: schedules.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'hotels' ? 'active' : ''}`}
          onClick={() => setActiveTab('hotels')}
        >
          {t('admin.hotelsTab', { count: hotels.length })}
        </button>
        <button
          type="button"
          className={`pill-btn ${activeTab === 'transport' ? 'active' : ''}`}
          onClick={() => setActiveTab('transport')}
        >
          {t('transport.adminRoutesTab', { count: routes.length })}
        </button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {confirmDelete && (
        <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span>
            Confirm permanent deletion of {confirmDelete.type} #{confirmDelete.id}?
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-danger btn-sm" onClick={executeDelete} disabled={saving}>
              {saving ? 'Deleting...' : 'Confirm Delete'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDelete(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: PACKAGES */}
      {activeTab === 'packages' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <form onSubmit={handleSavePackage} className="card">
            <div className="card-body">
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>
                {editingPkgId ? `Edit Package #${editingPkgId}` : 'Add New Tour Package'}
              </h3>

              <div className="grid grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-dest">
                    Ethiopian Destination
                  </label>
                  <select
                    id="pkg-dest"
                    className="form-control"
                    value={pkgForm.destination_id}
                    onChange={(e) => setPkgForm((p) => ({ ...p, destination_id: e.target.value }))}
                    required
                  >
                    <option value="">Select destination...</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-title">
                    Package Title
                  </label>
                  <input
                    id="pkg-title"
                    className="form-control"
                    value={pkgForm.title}
                    onChange={(e) => setPkgForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Tigray Rock Churches Expedition"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-price">
                    Price (ETB)
                  </label>
                  <input
                    id="pkg-price"
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={pkgForm.price}
                    onChange={(e) => setPkgForm((p) => ({ ...p, price: e.target.value }))}
                    placeholder="18500"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-days">
                    Duration (Days)
                  </label>
                  <input
                    id="pkg-days"
                    type="number"
                    min="1"
                    className="form-control"
                    value={pkgForm.duration_days}
                    onChange={(e) => setPkgForm((p) => ({ ...p, duration_days: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-group">
                    Max Group Size
                  </label>
                  <input
                    id="pkg-group"
                    type="number"
                    min="1"
                    className="form-control"
                    value={pkgForm.max_group_size}
                    onChange={(e) => setPkgForm((p) => ({ ...p, max_group_size: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-diff">
                    Difficulty
                  </label>
                  <select
                    id="pkg-diff"
                    className="form-control"
                    value={pkgForm.difficulty}
                    onChange={(e) => setPkgForm((p) => ({ ...p, difficulty: e.target.value }))}
                  >
                    <option value="easy">easy</option>
                    <option value="moderate">moderate</option>
                    <option value="challenging">challenging</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pkg-desc">
                  Description
                </label>
                <textarea
                  id="pkg-desc"
                  rows={2}
                  className="form-control"
                  value={pkgForm.description}
                  onChange={(e) => setPkgForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Highlights, lodge stays, and guided itinerary..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={pkgForm.is_active}
                    onChange={(e) => setPkgForm((p) => ({ ...p, is_active: e.target.checked }))}
                  />
                  Active (visible to tourists)
                </label>

                <div style={{ display: 'flex', gap: 10 }}>
                  {editingPkgId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setEditingPkgId(null);
                        setPkgForm({ ...EMPTY_PKG, destination_id: destinations[0]?.id || '' });
                      }}
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? 'Saving...' : editingPkgId ? 'Update Package' : '+ Create Package'}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="card">
            <div className="card-body table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Tour Package</th>
                    <th>Destination</th>
                    <th>Price (ETB)</th>
                    <th>Days</th>
                    <th>Difficulty</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {packages.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.title}</strong>
                      </td>
                      <td>{p.destination_name}</td>
                      <td>
                        <strong>{formatMoney(p.price)}</strong>
                      </td>
                      <td>{p.duration_days}d</td>
                      <td style={{ textTransform: 'capitalize' }}>{p.difficulty}</td>
                      <td>
                        <span className={`badge ${p.is_active ? 'badge-confirmed' : 'badge-cancelled'}`}>
                          {p.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingPkgId(p.id);
                              setPkgForm({
                                destination_id: p.destination_id,
                                title: p.title,
                                description: p.description || '',
                                price: p.price,
                                duration_days: p.duration_days,
                                max_group_size: p.max_group_size,
                                difficulty: p.difficulty || 'easy',
                                is_active: p.is_active,
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDelete({ type: 'package', id: p.id })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DESTINATIONS */}
      {activeTab === 'destinations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <form onSubmit={handleSaveDestination} className="card">
            <div className="card-body">
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>
                {editingDestId ? `Edit Destination #${editingDestId}` : 'Add Ethiopian Destination'}
              </h3>

              <div className="grid grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="dest-name">
                    Destination Name
                  </label>
                  <input
                    id="dest-name"
                    className="form-control"
                    value={destForm.name}
                    onChange={(e) => setDestForm((d) => ({ ...d, name: e.target.value }))}
                    placeholder="e.g. Axum"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="dest-country">
                    Country
                  </label>
                  <input
                    id="dest-country"
                    className="form-control"
                    value={destForm.country}
                    onChange={(e) => setDestForm((d) => ({ ...d, country: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="dest-region">
                    Region
                  </label>
                  <input
                    id="dest-region"
                    className="form-control"
                    value={destForm.region}
                    onChange={(e) => setDestForm((d) => ({ ...d, region: e.target.value }))}
                    placeholder="e.g. Tigray Highlands"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="dest-img">
                    Image URL
                  </label>
                  <input
                    id="dest-img"
                    className="form-control"
                    value={destForm.image_url}
                    onChange={(e) => setDestForm((d) => ({ ...d, image_url: e.target.value }))}
                    placeholder="https://images.unsplash.com/..."
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="dest-desc">
                  Description
                </label>
                <textarea
                  id="dest-desc"
                  rows={2}
                  className="form-control"
                  value={destForm.description}
                  onChange={(e) => setDestForm((d) => ({ ...d, description: e.target.value }))}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                {editingDestId && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditingDestId(null);
                      setDestForm(EMPTY_DEST);
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? 'Saving...' : editingDestId ? 'Update Destination' : '+ Add Destination'}
                </button>
              </div>
            </div>
          </form>

          <div className="card">
            <div className="card-body table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Photo</th>
                    <th>Name</th>
                    <th>Region</th>
                    <th>Active Tours</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {destinations.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <img
                          src={getTourismImage(d.image_url, d.id)}
                          alt={d.name}
                          onError={handleImageFallback(d.id)}
                          style={{ width: 72, height: 48, objectFit: 'cover', borderRadius: 6 }}
                        />
                      </td>
                      <td>
                        <strong>{d.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{d.country}</div>
                      </td>
                      <td>{d.region || '—'}</td>
                      <td>{d.package_count}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingDestId(d.id);
                              setDestForm({
                                name: d.name,
                                country: d.country,
                                region: d.region || '',
                                description: d.description || '',
                                image_url: d.image_url || '',
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDelete({ type: 'destination', id: d.id })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SCHEDULES */}
      {activeTab === 'schedules' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <form onSubmit={handleSaveSchedule} className="card">
            <div className="card-body">
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>
                {editingSchedId ? `Edit Schedule #${editingSchedId}` : 'Create Departure Schedule'}
              </h3>

              <div className="grid grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="sched-pkg">
                    Tour Package
                  </label>
                  <select
                    id="sched-pkg"
                    className="form-control"
                    value={schedForm.package_id}
                    onChange={(e) => setSchedForm((s) => ({ ...s, package_id: e.target.value }))}
                    required
                  >
                    <option value="">Select package...</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sched-guide">
                    Assigned Guide
                  </label>
                  <select
                    id="sched-guide"
                    className="form-control"
                    value={schedForm.guide_id}
                    onChange={(e) => setSchedForm((s) => ({ ...s, guide_id: e.target.value }))}
                  >
                    <option value="">Unassigned</option>
                    {guides.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.full_name} ({g.languages})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sched-seats">
                    Available Seats
                  </label>
                  <input
                    id="sched-seats"
                    type="number"
                    min="0"
                    className="form-control"
                    value={schedForm.available_seats}
                    onChange={(e) => setSchedForm((s) => ({ ...s, available_seats: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sched-start">
                    Start Date
                  </label>
                  <input
                    id="sched-start"
                    type="date"
                    className="form-control"
                    value={schedForm.start_date}
                    onChange={(e) => setSchedForm((s) => ({ ...s, start_date: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sched-end">
                    End Date
                  </label>
                  <input
                    id="sched-end"
                    type="date"
                    className="form-control"
                    value={schedForm.end_date}
                    onChange={(e) => setSchedForm((s) => ({ ...s, end_date: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                {editingSchedId && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditingSchedId(null);
                      setSchedForm({ ...EMPTY_SCHED, package_id: packages[0]?.id || '' });
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? 'Saving...' : editingSchedId ? 'Update Schedule' : '+ Create Schedule'}
                </button>
              </div>
            </div>
          </form>

          <div className="card">
            <div className="card-body table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Package</th>
                    <th>Dates</th>
                    <th>Guide</th>
                    <th>Seats Left</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.package_title}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {s.destination_name}
                        </div>
                      </td>
                      <td>
                        {formatDate(s.start_date)} &rarr; {formatDate(s.end_date)}
                      </td>
                      <td>{s.guide_name || 'Unassigned'}</td>
                      <td>
                        <span className={`badge ${s.available_seats > 0 ? 'badge-confirmed' : 'badge-cancelled'}`}>
                          {s.available_seats} seats
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingSchedId(s.id);
                              setSchedForm({
                                package_id: s.package_id,
                                guide_id: s.guide_id || '',
                                start_date: String(s.start_date).slice(0, 10),
                                end_date: String(s.end_date).slice(0, 10),
                                available_seats: s.available_seats,
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDelete({ type: 'schedule', id: s.id })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: HOTELS & ECO-LODGES */}
      {activeTab === 'hotels' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <form onSubmit={handleSaveHotel} className="card">
            <div className="card-body">
              <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>
                {editingHotelId ? `Edit Hotel #${editingHotelId}` : 'Add Ethiopian Hotel / Lodge'}
              </h3>

              <div className="grid grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-dest-id">
                    Destination
                  </label>
                  <select
                    id="hotel-dest-id"
                    className="form-control"
                    value={hotelForm.destination_id}
                    onChange={(e) => setHotelForm((h) => ({ ...h, destination_id: e.target.value }))}
                    required
                  >
                    <option value="">Select destination...</option>
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-name-in">
                    Hotel / Lodge Name
                  </label>
                  <input
                    id="hotel-name-in"
                    className="form-control"
                    value={hotelForm.name}
                    onChange={(e) => setHotelForm((h) => ({ ...h, name: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-rate-in">
                    Price / Night (ETB)
                  </label>
                  <input
                    id="hotel-rate-in"
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={hotelForm.price_per_night}
                    onChange={(e) =>
                      setHotelForm((h) => ({ ...h, price_per_night: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-rooms-in">
                    Total Rooms
                  </label>
                  <input
                    id="hotel-rooms-in"
                    type="number"
                    min="0"
                    className="form-control"
                    value={hotelForm.total_rooms}
                    onChange={(e) => setHotelForm((h) => ({ ...h, total_rooms: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-stars-in">
                    Star Rating
                  </label>
                  <select
                    id="hotel-stars-in"
                    className="form-control"
                    value={hotelForm.star_rating}
                    onChange={(e) => setHotelForm((h) => ({ ...h, star_rating: e.target.value }))}
                  >
                    {[5, 4, 3, 2, 1].map((s) => (
                      <option key={s} value={s}>
                        {s} Stars
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-addr-in">
                    Address
                  </label>
                  <input
                    id="hotel-addr-in"
                    className="form-control"
                    value={hotelForm.address}
                    onChange={(e) => setHotelForm((h) => ({ ...h, address: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-amen-in">
                    Amenities (comma-separated)
                  </label>
                  <input
                    id="hotel-amen-in"
                    className="form-control"
                    value={hotelForm.amenities}
                    onChange={(e) => setHotelForm((h) => ({ ...h, amenities: e.target.value }))}
                    placeholder="Wi-Fi, Breakfast Included, Mountain View"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="hotel-img-in">
                    Image URL
                  </label>
                  <input
                    id="hotel-img-in"
                    className="form-control"
                    value={hotelForm.image_url}
                    onChange={(e) => setHotelForm((h) => ({ ...h, image_url: e.target.value }))}
                    placeholder="https://images.unsplash.com/..."
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="hotel-desc-in">
                  Description
                </label>
                <textarea
                  id="hotel-desc-in"
                  rows={2}
                  className="form-control"
                  value={hotelForm.description}
                  onChange={(e) => setHotelForm((h) => ({ ...h, description: e.target.value }))}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={hotelForm.is_active}
                    onChange={(e) => setHotelForm((h) => ({ ...h, is_active: e.target.checked }))}
                  />
                  Active
                </label>

                <div style={{ display: 'flex', gap: 10 }}>
                  {editingHotelId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setEditingHotelId(null);
                        setHotelForm({ ...EMPTY_HOTEL, destination_id: destinations[0]?.id || '' });
                      }}
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? 'Saving...' : editingHotelId ? 'Update Hotel' : '+ Add Hotel'}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="card">
            <div className="card-body table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Hotel</th>
                    <th>Destination</th>
                    <th>Stars</th>
                    <th>Rate / Night (ETB)</th>
                    <th>Rooms</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {hotels.map((h) => (
                    <tr key={h.id}>
                      <td>
                        <strong>{h.name}</strong>
                      </td>
                      <td>{h.destination_name}</td>
                      <td>{'★'.repeat(h.star_rating)}</td>
                      <td>
                        <strong>{formatMoney(h.price_per_night)}</strong>
                      </td>
                      <td>{h.total_rooms}</td>
                      <td>
                        <span className={`badge ${h.is_active ? 'badge-confirmed' : 'badge-cancelled'}`}>
                          {h.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingHotelId(h.id);
                              setHotelForm({
                                destination_id: h.destination_id,
                                name: h.name,
                                description: h.description || '',
                                address: h.address || '',
                                star_rating: h.star_rating,
                                price_per_night: h.price_per_night,
                                total_rooms: h.total_rooms,
                                amenities: h.amenities || '',
                                image_url: h.image_url || '',
                                is_active: h.is_active,
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDelete({ type: 'hotel', id: h.id })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TRANSPORT ROUTES TAB */}
      {activeTab === 'transport' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <form className="card" onSubmit={handleSaveRoute}>
            <div className="card-body">
              <h3 style={{ margin: '0 0 14px', color: 'var(--navy)' }}>
                {editingRouteId ? 'Edit Transport Route' : 'Add Ethiopian Transport Route'}
              </h3>

              <div className="filter-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="route-dest-in">
                    Destination
                  </label>
                  <select
                    id="route-dest-in"
                    className="form-control"
                    value={routeForm.destination_id}
                    onChange={(e) => setRouteForm((r) => ({ ...r, destination_id: e.target.value }))}
                    required
                  >
                    {destinations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-title-in">
                    Route Title
                  </label>
                  <input
                    id="route-title-in"
                    className="form-control"
                    value={routeForm.title}
                    onChange={(e) => setRouteForm((r) => ({ ...r, title: e.target.value }))}
                    placeholder="Addis Airport to Lalibela 4x4 Transfer"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-veh-in">
                    Vehicle Type
                  </label>
                  <select
                    id="route-veh-in"
                    className="form-control"
                    value={routeForm.vehicle_type}
                    onChange={(e) => setRouteForm((r) => ({ ...r, vehicle_type: e.target.value }))}
                  >
                    <option value="4x4 Land Cruiser">4x4 Land Cruiser</option>
                    <option value="Tourist Minibus">Tourist Minibus</option>
                    <option value="Luxury Coach">Luxury Coach</option>
                    <option value="Sedan">Sedan</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-origin-in">
                    Origin / Pickup Hub
                  </label>
                  <input
                    id="route-origin-in"
                    className="form-control"
                    value={routeForm.origin}
                    onChange={(e) => setRouteForm((r) => ({ ...r, origin: e.target.value }))}
                    placeholder="Addis Ababa Bole Airport"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-dropoff-in">
                    Dropoff Destination
                  </label>
                  <input
                    id="route-dropoff-in"
                    className="form-control"
                    value={routeForm.dropoff}
                    onChange={(e) => setRouteForm((r) => ({ ...r, dropoff: e.target.value }))}
                    placeholder="Lalibela Town Center"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-price-in">
                    Price / Seat (ETB)
                  </label>
                  <input
                    id="route-price-in"
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={routeForm.price}
                    onChange={(e) => setRouteForm((r) => ({ ...r, price: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-cap-in">
                    Seat Capacity
                  </label>
                  <input
                    id="route-cap-in"
                    type="number"
                    min="1"
                    className="form-control"
                    value={routeForm.capacity}
                    onChange={(e) => setRouteForm((r) => ({ ...r, capacity: e.target.value }))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-time-in">
                    Departure Time
                  </label>
                  <input
                    id="route-time-in"
                    className="form-control"
                    value={routeForm.departure_time}
                    onChange={(e) => setRouteForm((r) => ({ ...r, departure_time: e.target.value }))}
                    placeholder="07:30 AM"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="route-img-in">
                    Image URL
                  </label>
                  <input
                    id="route-img-in"
                    className="form-control"
                    value={routeForm.image_url}
                    onChange={(e) => setRouteForm((r) => ({ ...r, image_url: e.target.value }))}
                    placeholder="https://images.unsplash.com/..."
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="route-desc-in">
                  Description
                </label>
                <textarea
                  id="route-desc-in"
                  rows={2}
                  className="form-control"
                  value={routeForm.description}
                  onChange={(e) => setRouteForm((r) => ({ ...r, description: e.target.value }))}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={routeForm.is_active}
                    onChange={(e) => setRouteForm((r) => ({ ...r, is_active: e.target.checked }))}
                  />
                  Active
                </label>

                <div style={{ display: 'flex', gap: 10 }}>
                  {editingRouteId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setEditingRouteId(null);
                        setRouteForm({ ...EMPTY_ROUTE, destination_id: destinations[0]?.id || '' });
                      }}
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? 'Saving...' : editingRouteId ? 'Update Route' : '+ Add Route'}
                  </button>
                </div>
              </div>
            </div>
          </form>

          <div className="card">
            <div className="card-body table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Route</th>
                    <th>Vehicle</th>
                    <th>Origin &rarr; Dropoff</th>
                    <th>Price / Seat (ETB)</th>
                    <th>Capacity</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {routes.map((rt) => (
                    <tr key={rt.id}>
                      <td>
                        <strong>{rt.title}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {rt.destination_name}
                        </div>
                      </td>
                      <td>{rt.vehicle_type}</td>
                      <td>
                        {rt.origin} &rarr; {rt.dropoff}
                      </td>
                      <td>
                        <strong>{formatMoney(rt.price)}</strong>
                      </td>
                      <td>{rt.capacity} seats</td>
                      <td>
                        <span className={`badge ${rt.is_active ? 'badge-confirmed' : 'badge-cancelled'}`}>
                          {rt.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingRouteId(rt.id);
                              setRouteForm({
                                destination_id: rt.destination_id,
                                title: rt.title,
                                vehicle_type: rt.vehicle_type,
                                origin: rt.origin,
                                dropoff: rt.dropoff,
                                price: rt.price,
                                capacity: rt.capacity,
                                departure_time: rt.departure_time || '',
                                description: rt.description || '',
                                image_url: rt.image_url || '',
                                is_active: rt.is_active,
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDelete({ type: 'route', id: rt.id })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
