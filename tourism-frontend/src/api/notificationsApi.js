import api from './axios';

export const notificationsApi = {
  getMy: (params) => api.get('/notifications/my', { params }).then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
  getAllAdmin: (params) => api.get('/notifications/admin/all', { params }).then((r) => r.data),
  sendAdminAlert: (payload) => api.post('/notifications/admin/send', payload).then((r) => r.data),
};
