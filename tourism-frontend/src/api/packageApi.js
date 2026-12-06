import api from './axios';

export const packageApi = {
  getDestinations: (params) => api.get('/destinations', { params }).then((r) => r.data),
  getDestinationById: (id) => api.get(`/destinations/${id}`).then((r) => r.data),
  getPackages: (params) => api.get('/packages', { params }).then((r) => r.data),
  getPackageById: (id) => api.get(`/packages/${id}`).then((r) => r.data),
  getSchedules: (params) => api.get('/schedules', { params }).then((r) => r.data),
  getReviews: (params) => api.get('/reviews', { params }).then((r) => r.data),
};
