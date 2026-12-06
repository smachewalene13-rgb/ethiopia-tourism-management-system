process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../src/config/db');

let server;
let baseUrl;
let adminToken;
let touristToken;
let secondTouristToken;

const createdUserEmails = [];
const createdScheduleIds = [];

async function request(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, body };
}

describe('Tourism Management System API (Stage 11 Integration & Security Suite)', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}/api`;
        resolve();
      });
    });

    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'sami@gmail.com', password: 'sami1234' }),
    });
    adminToken = adminLogin.body.token;

    const saraLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'sara@tourism.com', password: 'Password123!' }),
    });
    touristToken = saraLogin.body.token;

    const danielLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'daniel@tourism.com', password: 'Password123!' }),
    });
    secondTouristToken = danielLogin.body.token;
  });

  after(async () => {
    for (const schedId of createdScheduleIds) {
      await db.query('DELETE FROM bookings WHERE schedule_id = $1', [schedId]);
      await db.query('DELETE FROM tour_schedules WHERE id = $1', [schedId]);
    }
    for (const email of createdUserEmails) {
      await db.query('DELETE FROM users WHERE email = $1', [email]);
    }

    await new Promise((resolve) => server.close(resolve));
    await db.pool.end();
  });

  it('GET /api/health returns database ok and security headers', async () => {
    const res = await request('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'tourism_db');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('x-content-type-options'));
  });

  it('Auth enforces validation, rejects duplicate email, and prevents role escalation', async () => {
    const bad = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name: '', email: 'invalid', password: '123' }),
    });
    assert.equal(bad.status, 400);
    assert.ok(Array.isArray(bad.body.errors));

    const testEmail = `stage11_${Date.now()}@example.com`;
    createdUserEmails.push(testEmail);

    const reg = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: 'Stage11 Tester',
        email: testEmail,
        password: 'Password123!',
        role: 'admin',
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.role, 'tourist');
    assert.ok(reg.body.token);

    const dup = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: 'Stage11 Tester',
        email: testEmail,
        password: 'Password123!',
      }),
    });
    assert.equal(dup.status, 409);

    const unauth = await request('/auth/me');
    assert.equal(unauth.status, 401);

    const me = await request('/auth/me', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'sami@gmail.com');
    assert.equal(me.body.user.role, 'admin');
  });

  it('RBAC blocks tourist from admin endpoints and validates URL/query inputs', async () => {
    const adminStatsBlocked = await request('/admin/stats', {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(adminStatsBlocked.status, 403);

    const adminStatsOk = await request('/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminStatsOk.status, 200);
    assert.ok(typeof adminStatsOk.body.totals.revenue === 'number');

    const badUrl = await request('/destinations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ name: 'Bad URL', country: 'Ethiopia', image_url: 'javascript:alert(1)' }),
    });
    assert.equal(badUrl.status, 400);

    const badId = await request('/packages/not-a-number');
    assert.equal(badId.status, 400);
  });

  it('Ethiopian destinations and ETB package filters return expected records', async () => {
    const dests = await request('/destinations');
    assert.equal(dests.status, 200);
    assert.ok(dests.body.length >= 6);
    assert.ok(dests.body.every((d) => d.country === 'Ethiopia'));

    const filtered = await request('/packages?duration=medium&min=15000&max=30000');
    assert.equal(filtered.status, 200);
    assert.ok(filtered.body.length >= 1);
    for (const pkg of filtered.body) {
      assert.ok(pkg.duration_days >= 4 && pkg.duration_days <= 5);
      assert.ok(Number(pkg.price) >= 15000 && Number(pkg.price) <= 30000);
    }
  });

  it('Booking row locking prevents overbooking, payment confirms, and cancellation restores seats + refunds', async () => {
    const start = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 34 * 86400000).toISOString().slice(0, 10);

    const schedRes = await request('/schedules', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        package_id: 1,
        start_date: start,
        end_date: end,
        available_seats: 2,
      }),
    });
    assert.equal(schedRes.status, 201);
    const schedId = schedRes.body.id;
    createdScheduleIds.push(schedId);

    // Simultaneous requests for the last 2 seats
    const [b1, b2] = await Promise.all([
      request('/bookings', {
        method: 'POST',
        headers: { Authorization: `Bearer ${touristToken}` },
        body: JSON.stringify({ schedule_id: schedId, guests: 2 }),
      }),
      request('/bookings', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secondTouristToken}` },
        body: JSON.stringify({ schedule_id: schedId, guests: 2 }),
      }),
    ]);

    const statuses = [b1.status, b2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const winner = b1.status === 201 ? b1.body : b2.body;
    const winnerToken = b1.status === 201 ? touristToken : secondTouristToken;
    const loserToken = b1.status === 201 ? secondTouristToken : touristToken;

    // Non-owner cannot pay or cancel another user's booking
    const otherPay = await request('/payments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${loserToken}` },
      body: JSON.stringify({ booking_id: winner.id, method: 'card' }),
    });
    assert.equal(otherPay.status, 403);

    // Owner pays -> booking becomes confirmed
    const pay = await request('/payments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${winnerToken}` },
      body: JSON.stringify({ booking_id: winner.id, method: 'mobile_money' }),
    });
    assert.equal(pay.status, 201);
    assert.equal(pay.body.payment.status, 'paid');
    assert.equal(pay.body.booking.status, 'confirmed');

    // Owner cancels -> booking cancelled, seats restored to 2, payment refunded
    const cancel = await request(`/bookings/${winner.id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${winnerToken}` },
    });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.status, 'cancelled');

    const schedAfter = await db.query('SELECT available_seats FROM tour_schedules WHERE id = $1', [
      schedId,
    ]);
    assert.equal(schedAfter.rows[0].available_seats, 2);

    const payAfter = await db.query('SELECT status FROM payments WHERE booking_id = $1', [
      winner.id,
    ]);
    assert.equal(payAfter.rows[0].status, 'refunded');
  });

  it('Reviews require completed tour and 404 routes do not leak stack traces', async () => {
    const revBlocked = await request('/reviews', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secondTouristToken}` },
      body: JSON.stringify({ package_id: 3, rating: 5, comment: 'Test' }),
    });
    assert.equal(revBlocked.status, 403);

    const notFound = await request('/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.stack, undefined);
  });

  it('Profile update, change password, and forgot/reset password flow work end-to-end', async () => {
    const email = `prof_${Date.now()}@example.com`;
    createdUserEmails.push(email);

    const reg = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: 'Original Name',
        email,
        password: 'Password123!',
      }),
    });
    assert.equal(reg.status, 201);
    const token = reg.body.token;

    // 1. Update profile
    const profRes = await request('/auth/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ full_name: 'Updated Name', phone: '+251-911-999888' }),
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.user.full_name, 'Updated Name');
    assert.equal(profRes.body.user.phone, '+251-911-999888');

    // 2. Wrong current password rejected
    const badPw = await request('/auth/password', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ current_password: 'WrongPassword!', new_password: 'NewPassword123!' }),
    });
    assert.equal(badPw.status, 401);

    // 3. Change password succeeds & new password works
    const okPw = await request('/auth/password', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ current_password: 'Password123!', new_password: 'NewPassword123!' }),
    });
    assert.equal(okPw.status, 200);

    const loginNew = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'NewPassword123!' }),
    });
    assert.equal(loginNew.status, 200);

    // 4. Forgot password -> reset password -> token cannot be reused
    const forgot = await request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.dev_reset_token);

    const reset = await request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: forgot.body.dev_reset_token,
        new_password: 'ResetPassword99!',
      }),
    });
    assert.equal(reset.status, 200);

    const reuse = await request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: forgot.body.dev_reset_token,
        new_password: 'AnotherPassword99!',
      }),
    });
    assert.equal(reuse.status, 400);

    const loginAfterReset = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'ResetPassword99!' }),
    });
    assert.equal(loginAfterReset.status, 200);
  });

  it('Admin payments ledger and review moderation endpoints enforce RBAC and work cleanly', async () => {
    const payBlocked = await request('/payments', {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(payBlocked.status, 403);

    const payList = await request('/payments', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(payList.status, 200);
    assert.ok(Array.isArray(payList.body));
    assert.ok(payList.body.length >= 1);

    const revList = await request('/reviews');
    assert.equal(revList.status, 200);
    assert.ok(revList.body.length >= 1);

    // Non-owner tourist cannot delete another user's review
    const otherRev = revList.body.find((r) => r.package_id === 1);
    const delBlocked = await request(`/reviews/${otherRev.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${secondTouristToken}` },
    });
    assert.equal(delBlocked.status, 403);
  });

  it('Lifecycle maintenance expires unpaid pending holds, restores seats, and completes past tours', async () => {
    const blocked = await request('/admin/maintenance', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(blocked.status, 403);

    // 1. Create a future schedule with 5 seats and an expired pending booking (> 24h old)
    const futureStart = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
    const futureEnd = new Date(Date.now() + 44 * 86400000).toISOString().slice(0, 10);
    const futureSched = await request('/schedules', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        package_id: 1,
        start_date: futureStart,
        end_date: futureEnd,
        available_seats: 5,
      }),
    });
    assert.equal(futureSched.status, 201);
    createdScheduleIds.push(futureSched.body.id);

    const pendingBook = await request('/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ schedule_id: futureSched.body.id, guests: 3 }),
    });
    assert.equal(pendingBook.status, 201);

    // Age the unpaid pending booking to 30 hours ago
    await db.query(
      "UPDATE bookings SET created_at = now() - INTERVAL '30 hours' WHERE id = $1",
      [pendingBook.body.id]
    );

    // 2. Create a past schedule with a confirmed booking
    const pastStart = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
    const pastEnd = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    const pastSched = await request('/schedules', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        package_id: 2,
        start_date: pastStart,
        end_date: pastEnd,
        available_seats: 4,
      }),
    });
    assert.equal(pastSched.status, 201);
    createdScheduleIds.push(pastSched.body.id);

    const pastConfirmed = await db.query(
      `INSERT INTO bookings (user_id, schedule_id, guests, total_price, status)
       VALUES (5, $1, 1, 26500.00, 'confirmed') RETURNING id`,
      [pastSched.body.id]
    );

    // 3. Run maintenance endpoint as admin
    const maint = await request('/admin/maintenance', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(maint.status, 200);
    assert.ok(maint.body.expired_pending_count >= 1);
    assert.ok(maint.body.restored_seats >= 3);
    assert.ok(maint.body.completed_count >= 1);

    const pendingAfter = await db.query('SELECT status FROM bookings WHERE id = $1', [
      pendingBook.body.id,
    ]);
    assert.equal(pendingAfter.rows[0].status, 'cancelled');

    const schedAfter = await db.query('SELECT available_seats FROM tour_schedules WHERE id = $1', [
      futureSched.body.id,
    ]);
    assert.equal(schedAfter.rows[0].available_seats, 5);

    const confirmedAfter = await db.query('SELECT status FROM bookings WHERE id = $1', [
      pastConfirmed.rows[0].id,
    ]);
    assert.equal(confirmedAfter.rows[0].status, 'completed');
  });

  it('Online payment gateway initiates pending checkout and webhook confirms booking', async () => {
    const start = new Date(Date.now() + 50 * 86400000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 54 * 86400000).toISOString().slice(0, 10);
    const sched = await request('/schedules', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ package_id: 1, start_date: start, end_date: end, available_seats: 4 }),
    });
    assert.equal(sched.status, 201);
    createdScheduleIds.push(sched.body.id);

    const book = await request('/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ schedule_id: sched.body.id, guests: 1 }),
    });
    assert.equal(book.status, 201);

    // 1. Initiate Telebirr checkout -> pending payment
    const initFail = await request('/payments/initiate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ booking_id: book.body.id, gateway: 'telebirr' }),
    });
    assert.equal(initFail.status, 201);
    assert.equal(initFail.body.payment.status, 'pending');

    // 2. Failed webhook keeps booking pending
    const hookFail = await request('/payments/webhook', {
      method: 'POST',
      body: JSON.stringify({ tx_ref: initFail.body.tx_ref, status: 'failed' }),
    });
    assert.equal(hookFail.status, 200);
    assert.equal(hookFail.body.payment.status, 'failed');
    assert.equal(hookFail.body.booking.status, 'pending');

    // 3. Retry with Chapa checkout -> success webhook confirms booking
    const initOk = await request('/payments/initiate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ booking_id: book.body.id, gateway: 'chapa' }),
    });
    assert.equal(initOk.status, 201);

    const hookOk = await request('/payments/webhook', {
      method: 'POST',
      body: JSON.stringify({ tx_ref: initOk.body.tx_ref, status: 'success' }),
    });
    assert.equal(hookOk.status, 200);
    assert.equal(hookOk.body.payment.status, 'paid');
    assert.equal(hookOk.body.booking.status, 'confirmed');
  });

  it('Hotels catalog, admin CRUD, overlapping room-lock booking, pay, and cancel work cleanly', async () => {
    const listRes = await request('/hotels');
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.length >= 6);

    // Admin creates a temporary hotel with 2 rooms
    const createHotel = await request('/hotels', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        destination_id: 1,
        name: 'Test Lalibela Lodge',
        price_per_night: 4000,
        total_rooms: 2,
        star_rating: 4,
      }),
    });
    assert.equal(createHotel.status, 201);
    const hotelId = createHotel.body.id;

    try {
      const checkIn = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
      const checkOut = new Date(Date.now() + 23 * 86400000).toISOString().slice(0, 10);

      // Simultaneous overlapping bookings for 2 rooms each -> one 201, one 409
      const [hb1, hb2] = await Promise.all([
        request('/hotels/bookings', {
          method: 'POST',
          headers: { Authorization: `Bearer ${touristToken}` },
          body: JSON.stringify({
            hotel_id: hotelId,
            check_in: checkIn,
            check_out: checkOut,
            rooms: 2,
            guests: 3,
          }),
        }),
        request('/hotels/bookings', {
          method: 'POST',
          headers: { Authorization: `Bearer ${secondTouristToken}` },
          body: JSON.stringify({
            hotel_id: hotelId,
            check_in: checkIn,
            check_out: checkOut,
            rooms: 2,
            guests: 2,
          }),
        }),
      ]);

      assert.deepEqual([hb1.status, hb2.status].sort((a, b) => a - b), [201, 409]);

      const winner = hb1.status === 201 ? hb1.body : hb2.body;
      const winnerToken = hb1.status === 201 ? touristToken : secondTouristToken;
      assert.equal(Number(winner.total_price), 24000); // 4000 * 3 nights * 2 rooms

      const payStay = await request(`/hotels/bookings/${winner.id}/pay`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${winnerToken}` },
      });
      assert.equal(payStay.status, 200);
      assert.equal(payStay.body.status, 'confirmed');

      const cancelStay = await request(`/hotels/bookings/${winner.id}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${winnerToken}` },
      });
      assert.equal(cancelStay.status, 200);
      assert.equal(cancelStay.body.status, 'cancelled');
    } finally {
      await db.query('DELETE FROM hotels WHERE id = $1', [hotelId]);
    }
  });

  it('supports transport route CRUD, capacity overbooking protection, and transfer lifecycle', async () => {
    const listRes = await request('/transport');
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.length >= 6);

    const routeCreate = await request('/transport', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        destination_id: 1,
        title: 'Test Shuttle Airport -> Lalibela',
        vehicle_type: '4x4 Land Cruiser',
        origin: 'Bole Airport',
        dropoff: 'Lalibela Center',
        price: 3200,
        capacity: 3,
        departure_time: '08:00 AM',
      }),
    });
    assert.equal(routeCreate.status, 201);
    const routeId = routeCreate.body.id;

    try {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

      // Simultaneous bookings for 2 + 2 passengers against capacity 3 => one succeeds (201), one blocked (409)
      const [bookA, bookB] = await Promise.all([
        request('/transport/bookings', {
          method: 'POST',
          headers: { Authorization: `Bearer ${touristToken}` },
          body: JSON.stringify({
            route_id: routeId,
            travel_date: tomorrow,
            passengers: 2,
            pickup_location: 'Bole Terminal 2',
          }),
        }),
        request('/transport/bookings', {
          method: 'POST',
          headers: { Authorization: `Bearer ${secondTouristToken}` },
          body: JSON.stringify({
            route_id: routeId,
            travel_date: tomorrow,
            passengers: 2,
            pickup_location: 'Skylight Hotel',
          }),
        }),
      ]);

      const statuses = [bookA.status, bookB.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);

      const winnerBooking = bookA.status === 201 ? bookA.body : bookB.body;
      const winnerToken = bookA.status === 201 ? touristToken : secondTouristToken;

      const payRes = await request(`/transport/bookings/${winnerBooking.id}/pay`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${winnerToken}` },
      });
      assert.equal(payRes.status, 200);
      assert.equal(payRes.body.status, 'confirmed');

      const myRes = await request('/transport/bookings/my', {
        headers: { Authorization: `Bearer ${winnerToken}` },
      });
      assert.equal(myRes.status, 200);
      assert.ok(myRes.body.some((tb) => tb.id === winnerBooking.id && tb.status === 'confirmed'));

      const cancelRes = await request(`/transport/bookings/${winnerBooking.id}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${winnerToken}` },
      });
      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.body.status, 'cancelled');
    } finally {
      await db.query('DELETE FROM transport_routes WHERE id = $1', [routeId]);
    }
  });

  it('dispatches, lists, and marks Email/SMS notifications read with admin audit RBAC', async () => {
    // Tourist should have unread/logged notifications from prior booking/payment/reset tests
    const beforeMy = await request('/notifications/my', {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(beforeMy.status, 200);
    assert.ok(Array.isArray(beforeMy.body.items));
    assert.ok(beforeMy.body.items.length >= 1);

    // RBAC: tourist cannot read admin audit log
    const deniedAdmin = await request('/notifications/admin/all', {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(deniedAdmin.status, 403);

    // Find Sara's user id so admin sends a direct Email alert
    const usersRes = await db.query("SELECT id FROM users WHERE email = 'sara@tourism.com'");
    const saraId = usersRes.rows[0].id;

    const sendRes = await request('/notifications/admin/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        user_id: saraId,
        subject: 'Simien Trek Weather Advisory',
        message: 'Pack warm layers for tonight at Sankaber Camp.',
        channels: ['email'],
      }),
    });
    assert.equal(sendRes.status, 201);
    const createdId = sendRes.body.notifications[0].id;

    try {
      const afterMy = await request('/notifications/my', {
        headers: { Authorization: `Bearer ${touristToken}` },
      });
      assert.equal(afterMy.status, 200);
      assert.ok(afterMy.body.items.some((n) => n.id === createdId && n.is_read === false));

      const markOne = await request(`/notifications/${createdId}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${touristToken}` },
      });
      assert.equal(markOne.status, 200);
      assert.equal(markOne.body.is_read, true);

      const markAll = await request('/notifications/read-all', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${touristToken}` },
      });
      assert.equal(markAll.status, 200);

      const afterAll = await request('/notifications/my', {
        headers: { Authorization: `Bearer ${touristToken}` },
      });
      assert.equal(afterAll.body.unread_count, 0);

      const adminAudit = await request('/notifications/admin/all', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(adminAudit.status, 200);
      assert.ok(adminAudit.body.some((n) => n.id === createdId));
    } finally {
      await db.query('DELETE FROM notifications WHERE id = $1', [createdId]);
    }
  });

  it('serves admin analytics series, CSV reports, and authorized booking receipts', async () => {
    const statsRes = await request('/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.monthly_revenue.length, 6);
    assert.ok(Array.isArray(statsRes.body.top_packages));
    assert.ok(Array.isArray(statsRes.body.revenue_by_method));
    assert.ok('hotel_revenue' in statsRes.body.totals);
    assert.ok('transport_revenue' in statsRes.body.totals);

    // RBAC on CSV exports
    const deniedCsv = await fetch(`${baseUrl}/admin/export/bookings.csv`, {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(deniedCsv.status, 403);

    const bookingsCsvRes = await fetch(`${baseUrl}/admin/export/bookings.csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(bookingsCsvRes.status, 200);
    assert.match(bookingsCsvRes.headers.get('content-type') || '', /text\/csv/i);
    const bookingsCsvText = await bookingsCsvRes.text();
    assert.ok(bookingsCsvText.includes('Booking ID,Tourist Name,Tourist Email'));

    const paymentsCsvRes = await fetch(`${baseUrl}/admin/export/payments.csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(paymentsCsvRes.status, 200);
    const paymentsCsvText = await paymentsCsvRes.text();
    assert.ok(paymentsCsvText.includes('Payment ID,Booking ID,Tourist Name'));

    // Find a booking owned by Sara (touristToken) for receipt ownership verification
    const myBookings = await request('/bookings/my', {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(myBookings.status, 200);
    const saraBookingId = myBookings.body[0]?.id;
    assert.ok(saraBookingId, 'Expected Sara to have a seeded booking');

    const ownerReceipt = await request(`/bookings/${saraBookingId}/receipt`, {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(ownerReceipt.status, 200);
    assert.equal(ownerReceipt.body.id, saraBookingId);
    assert.ok(ownerReceipt.body.package_title);

    const otherReceiptDenied = await request(`/bookings/${saraBookingId}/receipt`, {
      headers: { Authorization: `Bearer ${secondTouristToken}` },
    });
    assert.equal(otherReceiptDenied.status, 403);
  });

  it('enforces Telebirr mobile phone OTP permission before confirming tour or transfer payments', async () => {
    const start = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 64 * 86400000).toISOString().slice(0, 10);
    const sched = await request('/schedules', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ package_id: 1, start_date: start, end_date: end, available_seats: 3 }),
    });
    assert.equal(sched.status, 201);
    createdScheduleIds.push(sched.body.id);

    const book = await request('/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ schedule_id: sched.body.id, guests: 1 }),
    });
    assert.equal(book.status, 201);

    // 1. Initiate Telebirr payment
    const initTb = await request('/payments/initiate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ booking_id: book.body.id, gateway: 'telebirr' }),
    });
    assert.equal(initTb.status, 201);

    // 2. Direct verify WITHOUT OTP must fail (400)
    const missingOtpRes = await request(`/payments/verify/${initTb.body.tx_ref}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ action: 'paid' }),
    });
    assert.equal(missingOtpRes.status, 400);

    // 3. Invalid phone number must fail (400)
    const badPhoneRes = await request(`/payments/request-otp/${initTb.body.tx_ref}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ phone: '12345' }),
    });
    assert.equal(badPhoneRes.status, 400);

    // 4. Valid Ethiopian phone requests 6-digit OTP
    const otpReq = await request(`/payments/request-otp/${initTb.body.tx_ref}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ phone: '0911223344' }),
    });
    assert.equal(otpReq.status, 200);
    assert.equal(otpReq.body.phone, '+251911223344');
    assert.match(otpReq.body.dev_otp, /^\d{6}$/);

    // 5. Wrong OTP code must fail (401)
    const wrongOtp = await request(`/payments/verify/${initTb.body.tx_ref}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ action: 'paid', otp_code: '000000' }),
    });
    assert.equal(wrongOtp.status, 401);

    // 6. Correct OTP verifies and confirms booking
    const rightOtp = await request(`/payments/verify/${initTb.body.tx_ref}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ action: 'paid', otp_code: otpReq.body.dev_otp }),
    });
    assert.equal(rightOtp.status, 200);
    assert.equal(rightOtp.body.payment.status, 'paid');
    assert.equal(rightOtp.body.booking.status, 'confirmed');

    // 7. Mobile challenge flow on a transport transfer
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const tbBook = await request('/transport/bookings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({
        route_id: 1,
        travel_date: tomorrow,
        passengers: 1,
        pickup_location: 'Skylight Hotel',
      }),
    });
    assert.equal(tbBook.status, 201);

    try {
      const chReq = await request('/payments/mobile-otp', {
        method: 'POST',
        headers: { Authorization: `Bearer ${touristToken}` },
        body: JSON.stringify({
          target_type: 'transport',
          target_id: tbBook.body.id,
          phone: '+251922334455',
        }),
      });
      assert.equal(chReq.status, 201);
      assert.match(chReq.body.dev_otp, /^\d{6}$/);

      const chVerify = await request('/payments/mobile-verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${touristToken}` },
        body: JSON.stringify({
          challenge_id: chReq.body.challenge_id,
          otp_code: chReq.body.dev_otp,
        }),
      });
      assert.equal(chVerify.status, 200);
      assert.equal(chVerify.body.booking.status, 'confirmed');
    } finally {
      await db.query('DELETE FROM transport_bookings WHERE id = $1', [tbBook.body.id]);
    }
  });

  it('uploads admin images via multer, enforces RBAC/MIME, serves /uploads statically, and links /uploads URLs', async () => {
    const fs = require('fs');
    const path = require('path');

    const rootBase = baseUrl.replace(/\/api$/, '');
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );

    // 1. Tourist forbidden from uploading
    const deniedForm = new FormData();
    deniedForm.append('image', new Blob([pngBytes], { type: 'image/png' }), 'test.png');
    const deniedRes = await fetch(`${baseUrl}/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: deniedForm,
    });
    assert.equal(deniedRes.status, 403);

    // 2. Non-image MIME rejected (400)
    const badForm = new FormData();
    badForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    const badRes = await fetch(`${baseUrl}/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    // 3. Admin uploads valid PNG -> 201 + /uploads/<file>
    const okForm = new FormData();
    okForm.append('image', new Blob([pngBytes], { type: 'image/png' }), 'simien.png');
    const upRes = await fetch(`${baseUrl}/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: okForm,
    });
    assert.equal(upRes.status, 201);
    const upBody = await upRes.json();
    assert.match(upBody.url, /^\/uploads\/.+\.png$/);

    let createdDestId = null;
    try {
      // 4. Uploaded file is served statically under /uploads/<filename>
      const staticRes = await fetch(`${rootBase}${upBody.url}`);
      assert.equal(staticRes.status, 200);
      assert.match(staticRes.headers.get('content-type') || '', /image\/png/i);

      // 5. Destination creation accepts /uploads/<filename>
      const destRes = await request('/destinations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: 'Upload Test Highland',
          country: 'Ethiopia',
          region: 'Tigray',
          image_url: upBody.url,
        }),
      });
      assert.equal(destRes.status, 201);
      createdDestId = destRes.body.id;
      assert.equal(destRes.body.image_url, upBody.url);
    } finally {
      if (createdDestId) {
        await db.query('DELETE FROM destinations WHERE id = $1', [createdDestId]);
      }
      const savedPath = path.resolve(__dirname, '../uploads', upBody.filename);
      if (fs.existsSync(savedPath)) {
        fs.unlinkSync(savedPath);
      }
    }
  });

  it('supports tourist wishlist toggle/list/remove and custom private tour quote workflow', async () => {
    // 1. Toggle package #1 and hotel #1 onto Sara wishlist
    const togglePkg = await request('/wishlist/toggle', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ item_type: 'package', item_id: 1 }),
    });
    assert.equal(togglePkg.status, 200);
    assert.equal(togglePkg.body.saved, true);

    const toggleHotel = await request('/wishlist/toggle', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ item_type: 'hotel', item_id: 1 }),
    });
    assert.equal(toggleHotel.status, 200);
    assert.equal(toggleHotel.body.saved, true);

    const myWish = await request('/wishlist/my', {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(myWish.status, 200);
    assert.ok(myWish.body.ids.package.includes(1));
    assert.ok(myWish.body.ids.hotel.includes(1));

    // Toggle package #1 off and remove hotel #1 cleanly
    const untogglePkg = await request('/wishlist/toggle', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({ item_type: 'package', item_id: 1 }),
    });
    assert.equal(untogglePkg.body.saved, false);

    const delHotel = await request('/wishlist/hotel/1', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    assert.equal(delHotel.status, 200);

    // 2. Custom Private Tour Request -> Admin Quote -> Tourist Accept
    const startDate = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
    const reqCreate = await request('/custom-requests', {
      method: 'POST',
      headers: { Authorization: `Bearer ${touristToken}` },
      body: JSON.stringify({
        destination_id: 1,
        title: 'Private 6-Day Lalibela & Gondar Expedition',
        preferred_start: startDate,
        duration_days: 6,
        guests: 4,
        budget_etb: 95000,
        interests: 'Cultural Heritage, Photography',
        notes: 'Need an Amharic and English guide with private 4x4.',
      }),
    });
    assert.equal(reqCreate.status, 201);
    const requestId = reqCreate.body.id;

    try {
      // Tourist forbidden from admin list
      const deniedAdminList = await request('/custom-requests', {
        headers: { Authorization: `Bearer ${touristToken}` },
      });
      assert.equal(deniedAdminList.status, 403);

      // Admin sends custom quote
      const adminQuote = await request(`/custom-requests/${requestId}/respond`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          status: 'quoted',
          admin_quote_etb: 92000,
          admin_response: 'Includes Land Cruiser, eco-lodge stays, and senior historian guide.',
        }),
      });
      assert.equal(adminQuote.status, 200);
      assert.equal(adminQuote.body.status, 'quoted');
      assert.equal(Number(adminQuote.body.admin_quote_etb), 92000);

      // Tourist accepts the quote
      const decideRes = await request(`/custom-requests/${requestId}/decide`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${touristToken}` },
        body: JSON.stringify({ action: 'accepted' }),
      });
      assert.equal(decideRes.status, 200);
      assert.equal(decideRes.body.status, 'accepted');
    } finally {
      await db.query('DELETE FROM custom_tour_requests WHERE id = $1', [requestId]);
    }
  });

  it('supports tourist Google Sign-In, prevents password login without password, and blocks admin OAuth', async () => {
    const googleEmail = `google.tourist.${Date.now()}@gmail.com`;

    try {
      // 1. New Google tourist creates account + returns JWT
      const gNew = await request('/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          email: googleEmail,
          full_name: 'Abebe Kebede',
        }),
      });
      assert.equal(gNew.status, 200);
      assert.ok(gNew.body.token);
      assert.equal(gNew.body.user.role, 'tourist');
      assert.equal(gNew.body.user.email, googleEmail);

      // 2. Password login on passwordless Google user returns clear 401
      const passFail = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: googleEmail, password: 'Password123!' }),
      });
      assert.equal(passFail.status, 401);

      // 3. Admin account blocked from Google Sign-In (403)
      const adminDenied = await request('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ email: 'sami@gmail.com', full_name: 'Sami Admin' }),
      });
      assert.equal(adminDenied.status, 403);

      // 4. Existing tourist links google_id cleanly
      const saraGoogle = await request('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ email: 'sara@tourism.com', full_name: 'Sara Ahmed' }),
      });
      assert.equal(saraGoogle.status, 200);
      assert.ok(saraGoogle.body.token);
      assert.equal(saraGoogle.body.user.role, 'tourist');
    } finally {
      await db.query('DELETE FROM users WHERE email = $1', [googleEmail]);
      await db.query("UPDATE users SET google_id = NULL WHERE email = 'sara@tourism.com'");
    }
  });
});
