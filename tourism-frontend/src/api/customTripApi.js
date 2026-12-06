import api from './axios';

export const customTripApi = {
  getMyWishlist: () => api.get('/wishlist/my').then((r) => r.data),
  toggleWishlist: (payload) => api.post('/wishlist/toggle', payload).then((r) => r.data),
  removeWishlistItem: (itemType, itemId) =>
    api.delete(`/wishlist/${itemType}/${itemId}`).then((r) => r.data),

  createCustomRequest: (payload) => api.post('/custom-requests', payload).then((r) => r.data),
  getMyCustomRequests: () => api.get('/custom-requests/my').then((r) => r.data),
  decideCustomRequest: (id, action) =>
    api.patch(`/custom-requests/${id}/decide`, { action }).then((r) => r.data),
  getAllCustomRequests: (params) => api.get('/custom-requests', { params }).then((r) => r.data),
  respondCustomRequest: (id, payload) =>
    api.patch(`/custom-requests/${id}/respond`, payload).then((r) => r.data),
};
