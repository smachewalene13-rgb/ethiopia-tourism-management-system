import api from './axios';

export const hotelApi = {
  getHotels: (params) => api.get('/hotels', { params }).then((r) => r.data),
  getHotelById: (id) => api.get(`/hotels/${id}`).then((r) => r.data),
  createHotel: (payload) => api.post('/hotels', payload).then((r) => r.data),
  updateHotel: (id, payload) => api.put(`/hotels/${id}`, payload).then((r) => r.data),
  deleteHotel: (id) => api.delete(`/hotels/${id}`).then((r) => r.data),

  createBooking: (payload) => api.post('/hotels/bookings', payload).then((r) => r.data),
  getMyBookings: () => api.get('/hotels/bookings/my').then((r) => r.data),
  getAllBookings: (params) => api.get('/hotels/bookings/all', { params }).then((r) => r.data),
  payBooking: (id) => api.patch(`/hotels/bookings/${id}/pay`).then((r) => r.data),
  cancelBooking: (id) => api.patch(`/hotels/bookings/${id}/cancel`).then((r) => r.data),
  updateBookingStatus: (id, status) =>
    api.patch(`/hotels/bookings/${id}/status`, { status }).then((r) => r.data),
};
