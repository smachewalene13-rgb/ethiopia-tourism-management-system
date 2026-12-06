import api from './axios';

export const adminApi = {
  getStats: () => api.get('/admin/stats').then((r) => r.data),
  getUsers: () => api.get('/admin/users').then((r) => r.data),
  updateUserRole: (id, payload) => api.patch(`/admin/users/${id}/role`, payload).then((r) => r.data),
  getGuides: () => api.get('/schedules/guides').then((r) => r.data),

  createDestination: (payload) => api.post('/destinations', payload).then((r) => r.data),
  updateDestination: (id, payload) => api.put(`/destinations/${id}`, payload).then((r) => r.data),
  deleteDestination: (id) => api.delete(`/destinations/${id}`).then((r) => r.data),

  createPackage: (payload) => api.post('/packages', payload).then((r) => r.data),
  updatePackage: (id, payload) => api.put(`/packages/${id}`, payload).then((r) => r.data),
  deletePackage: (id) => api.delete(`/packages/${id}`).then((r) => r.data),

  createSchedule: (payload) => api.post('/schedules', payload).then((r) => r.data),
  updateSchedule: (id, payload) => api.put(`/schedules/${id}`, payload).then((r) => r.data),
  deleteSchedule: (id) => api.delete(`/schedules/${id}`).then((r) => r.data),

  getAllBookings: (params) => api.get('/bookings', { params }).then((r) => r.data),
  updateBookingStatus: (id, status) =>
    api.patch(`/bookings/${id}/status`, { status }).then((r) => r.data),
  runLifecycleMaintenance: () => api.post('/admin/maintenance').then((r) => r.data),

  getAllPayments: () => api.get('/payments').then((r) => r.data),
  getAllReviews: (params) => api.get('/reviews', { params }).then((r) => r.data),
  deleteReview: (id) => api.delete(`/reviews/${id}`).then((r) => r.data),

  getAssignedSchedules: () => api.get('/schedules/assigned').then((r) => r.data),
  getScheduleGuests: (id) => api.get(`/schedules/${id}/guests`).then((r) => r.data),

  downloadCsv: async (endpoint, filename) => {
    const res = await api.get(endpoint, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  uploadImage: async (file) => {
    const formData = new FormData();
    formData.append('image', file);
    const res = await api.post('/uploads/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
};
