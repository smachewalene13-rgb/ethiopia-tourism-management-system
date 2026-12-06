import api from './axios';

export const transportApi = {
  getRoutes: (params) => api.get('/transport', { params }).then((r) => r.data),
  getRouteById: (id) => api.get(`/transport/${id}`).then((r) => r.data),
  createRoute: (payload) => api.post('/transport', payload).then((r) => r.data),
  updateRoute: (id, payload) => api.put(`/transport/${id}`, payload).then((r) => r.data),
  deleteRoute: (id) => api.delete(`/transport/${id}`).then((r) => r.data),

  createBooking: (payload) => api.post('/transport/bookings', payload).then((r) => r.data),
  getMyBookings: () => api.get('/transport/bookings/my').then((r) => r.data),
  getAllBookings: (params) => api.get('/transport/bookings/all', { params }).then((r) => r.data),
  payBooking: (id) => api.patch(`/transport/bookings/${id}/pay`).then((r) => r.data),
  cancelBooking: (id) => api.patch(`/transport/bookings/${id}/cancel`).then((r) => r.data),
  updateBookingStatus: (id, status) =>
    api.patch(`/transport/bookings/${id}/status`, { status }).then((r) => r.data),
};
