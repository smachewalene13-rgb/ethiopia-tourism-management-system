-- Tourism Management System (TMS) - PostgreSQL Schema

CREATE TYPE user_role AS ENUM ('tourist', 'guide', 'admin');
CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'cancelled', 'completed');
CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded');

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT,
  google_id     VARCHAR(120) UNIQUE,
  auth_provider VARCHAR(20) NOT NULL DEFAULT 'local',
  phone         VARCHAR(30),
  role          user_role NOT NULL DEFAULT 'tourist',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE destinations (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  country     VARCHAR(80) NOT NULL,
  region      VARCHAR(80),
  description TEXT,
  image_url   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tour_packages (
  id             SERIAL PRIMARY KEY,
  destination_id INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  title          VARCHAR(160) NOT NULL,
  description    TEXT,
  price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  duration_days  INT NOT NULL CHECK (duration_days > 0),
  max_group_size INT NOT NULL DEFAULT 20,
  difficulty     VARCHAR(20) DEFAULT 'easy',
  is_active      BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE guides (
  id        SERIAL PRIMARY KEY,
  user_id   INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  bio       TEXT,
  languages TEXT
);

CREATE TABLE tour_schedules (
  id              SERIAL PRIMARY KEY,
  package_id      INT NOT NULL REFERENCES tour_packages(id) ON DELETE CASCADE,
  guide_id        INT REFERENCES guides(id) ON DELETE SET NULL,
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  available_seats INT NOT NULL CHECK (available_seats >= 0),
  CHECK (end_date >= start_date)
);

CREATE TABLE bookings (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id),
  schedule_id INT NOT NULL REFERENCES tour_schedules(id),
  guests      INT NOT NULL CHECK (guests > 0),
  total_price NUMERIC(10,2) NOT NULL,
  status      booking_status NOT NULL DEFAULT 'pending',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id              SERIAL PRIMARY KEY,
  booking_id      INT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  amount          NUMERIC(10,2) NOT NULL,
  method          VARCHAR(30) NOT NULL,
  status          payment_status NOT NULL DEFAULT 'pending',
  transaction_ref VARCHAR(100),
  mobile_phone    VARCHAR(30),
  otp_hash        TEXT,
  otp_expires_at  TIMESTAMPTZ,
  otp_attempts    INT NOT NULL DEFAULT 0,
  otp_verified_at TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ
);

CREATE TABLE telebirr_challenges (
  id           SERIAL PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type  VARCHAR(20) NOT NULL CHECK (target_type IN ('hotel', 'transport')),
  target_id    INT NOT NULL,
  mobile_phone VARCHAR(30) NOT NULL,
  otp_hash     TEXT NOT NULL,
  expires_at   TIMESTAMPTZ NOT NULL,
  attempts     INT NOT NULL DEFAULT 0,
  verified_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE reviews (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_id INT NOT NULL REFERENCES tour_packages(id) ON DELETE CASCADE,
  rating     INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, package_id)
);

CREATE TABLE password_reset_tokens (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hotels (
  id              SERIAL PRIMARY KEY,
  destination_id  INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  name            VARCHAR(160) NOT NULL,
  description     TEXT,
  address         VARCHAR(200),
  star_rating     INT NOT NULL DEFAULT 4 CHECK (star_rating BETWEEN 1 AND 5),
  price_per_night NUMERIC(10,2) NOT NULL CHECK (price_per_night >= 0),
  total_rooms     INT NOT NULL DEFAULT 10 CHECK (total_rooms >= 0),
  amenities       TEXT,
  image_url       TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hotel_bookings (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hotel_id    INT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  check_in    DATE NOT NULL,
  check_out   DATE NOT NULL,
  rooms       INT NOT NULL CHECK (rooms > 0),
  guests      INT NOT NULL CHECK (guests > 0),
  total_price NUMERIC(10,2) NOT NULL,
  status      booking_status NOT NULL DEFAULT 'pending',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (check_out > check_in)
);

CREATE TABLE transport_routes (
  id             SERIAL PRIMARY KEY,
  destination_id INT NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  title          VARCHAR(160) NOT NULL,
  vehicle_type   VARCHAR(60) NOT NULL,
  origin         VARCHAR(120) NOT NULL,
  dropoff        VARCHAR(120) NOT NULL,
  price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  capacity       INT NOT NULL DEFAULT 6 CHECK (capacity > 0),
  departure_time VARCHAR(60),
  description    TEXT,
  image_url      TEXT,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE transport_bookings (
  id              SERIAL PRIMARY KEY,
  user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  route_id        INT NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
  travel_date     DATE NOT NULL,
  passengers      INT NOT NULL CHECK (passengers > 0),
  pickup_location VARCHAR(200),
  total_price     NUMERIC(10,2) NOT NULL,
  status          booking_status NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id              SERIAL PRIMARY KEY,
  user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel         VARCHAR(20) NOT NULL DEFAULT 'email',
  category        VARCHAR(40) NOT NULL DEFAULT 'booking',
  recipient       VARCHAR(160),
  subject         VARCHAR(200) NOT NULL,
  message         TEXT NOT NULL,
  delivery_status VARCHAR(20) NOT NULL DEFAULT 'logged',
  is_read         BOOLEAN NOT NULL DEFAULT false,
  metadata        JSONB DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE wishlist_items (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type  VARCHAR(20) NOT NULL CHECK (item_type IN ('package', 'hotel')),
  item_id    INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_type, item_id)
);

CREATE TABLE custom_tour_requests (
  id              SERIAL PRIMARY KEY,
  user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id  INT REFERENCES destinations(id) ON DELETE SET NULL,
  title           VARCHAR(180) NOT NULL,
  preferred_start DATE NOT NULL,
  duration_days   INT NOT NULL CHECK (duration_days > 0),
  guests          INT NOT NULL CHECK (guests > 0),
  budget_etb      NUMERIC(12,2) NOT NULL CHECK (budget_etb >= 0),
  interests       TEXT,
  notes           TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'submitted'
                  CHECK (status IN ('submitted', 'reviewing', 'quoted', 'accepted', 'declined')),
  admin_quote_etb NUMERIC(12,2),
  admin_response  TEXT,
  responded_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_packages_destination ON tour_packages(destination_id);
CREATE INDEX idx_schedules_package ON tour_schedules(package_id, start_date);
CREATE INDEX idx_bookings_user ON bookings(user_id);
CREATE INDEX idx_bookings_schedule ON bookings(schedule_id);
CREATE INDEX idx_reset_tokens_user ON password_reset_tokens(user_id);
CREATE INDEX idx_hotels_destination ON hotels(destination_id);
CREATE INDEX idx_hotel_bookings_user ON hotel_bookings(user_id);
CREATE INDEX idx_hotel_bookings_hotel_dates ON hotel_bookings(hotel_id, check_in, check_out);
CREATE INDEX idx_transport_destination ON transport_routes(destination_id);
CREATE INDEX idx_transport_bookings_user ON transport_bookings(user_id);
CREATE INDEX idx_transport_bookings_route_date ON transport_bookings(route_id, travel_date);
CREATE INDEX idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_wishlist_user ON wishlist_items(user_id, item_type);
CREATE INDEX idx_custom_requests_user ON custom_tour_requests(user_id, created_at DESC);
