import api from './axios';

export const bookingApi = {
  create: (payload) => api.post('/bookings', payload).then((r) => r.data),
  getMyBookings: () => api.get('/bookings/my').then((r) => r.data),
  cancel: (id) => api.patch(`/bookings/${id}/cancel`).then((r) => r.data),
  pay: (payload) => api.post('/payments', payload).then((r) => r.data),
  initiateGateway: (payload) => api.post('/payments/initiate', payload).then((r) => r.data),
  getTransaction: (txRef) => api.get(`/payments/tx/${txRef}`).then((r) => r.data),
  requestTelebirrOtp: (txRef, phone) =>
    api.post(`/payments/request-otp/${txRef}`, { phone }).then((r) => r.data),
  verifyGateway: (txRef, action = 'paid', otpCode) =>
    api
      .post(`/payments/verify/${txRef}`, {
        action,
        ...(otpCode ? { otp_code: otpCode } : {}),
      })
      .then((r) => r.data),
  requestMobileChallenge: (payload) =>
    api.post('/payments/mobile-otp', payload).then((r) => r.data),
  verifyMobileChallenge: (payload) =>
    api.post('/payments/mobile-verify', payload).then((r) => r.data),
  getMyPayments: () => api.get('/payments/my').then((r) => r.data),
  getReceipt: (id) => api.get(`/bookings/${id}/receipt`).then((r) => r.data),
  createReview: (payload) => api.post('/reviews', payload).then((r) => r.data),
};
