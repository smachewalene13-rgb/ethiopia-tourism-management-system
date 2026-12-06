-- Tourism Management System (TMS) - Ethiopian Destinations Seed Data
-- Admin login: sami@gmail.com / sami1234 | Other seeded users: Password123!

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users
INSERT INTO users (full_name, email, password_hash, phone, role) VALUES
  ('Sami Admin', 'sami@gmail.com', crypt('sami1234', gen_salt('bf', 10)), '+251-911-000100', 'admin'),
  ('Selamawit Tadesse', 'elena.guide@tourism.com', crypt('Password123!', gen_salt('bf', 10)), '+251-911-000101', 'guide'),
  ('Dawit Mekonnen', 'marco.guide@tourism.com', crypt('Password123!', gen_salt('bf', 10)), '+251-911-000102', 'guide'),
  ('Sara Ahmed', 'sara@tourism.com', crypt('Password123!', gen_salt('bf', 10)), '+251-911-000103', 'tourist'),
  ('Daniel Lee', 'daniel@tourism.com', crypt('Password123!', gen_salt('bf', 10)), '+251-911-000104', 'tourist');

-- 2. Guides
INSERT INTO guides (user_id, bio, languages)
SELECT id, 'Certified Ethiopian heritage and highlands expedition leader with 10 years of experience.', 'Amharic, English, French'
FROM users WHERE email = 'elena.guide@tourism.com';

INSERT INTO guides (user_id, bio, languages)
SELECT id, 'Rift Valley, Simien alpine trekking, and wildlife specialist.', 'Amharic, English, Afaan Oromo'
FROM users WHERE email = 'marco.guide@tourism.com';

-- 3. Ethiopian Destinations
INSERT INTO destinations (name, country, region, description, image_url) VALUES
  ('Lalibela', 'Ethiopia', 'Amhara Highlands', 'UNESCO World Heritage town famed for 11 medieval monolithic rock-hewn churches carved from living pink basalt.', 'https://images.unsplash.com/photo-1523805009345-7448845a9e53?auto=format&fit=crop&w=1000&q=80'),
  ('Simien Mountains', 'Ethiopia', 'North Gondar', 'Dramatic jagged peaks, Ras Dashen summits, deep gorges, and rare Gelada baboons with mountain eco-lodges.', 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=1000&q=80'),
  ('Danakil Depression', 'Ethiopia', 'Afar Region', 'Neon sulfur springs of Dallol, vast salt flats, Afar camel caravans, and the glowing Erta Ale lava lake.', 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1000&q=80'),
  ('Gondar & Lake Tana', 'Ethiopia', 'Lake Tana Basin', '17th-century Royal Enclosure castles of Fasil Ghebbi, Blue Nile Falls, and ancient island monasteries.', 'https://images.unsplash.com/photo-1489749798305-4fea3ae63d43?auto=format&fit=crop&w=1000&q=80'),
  ('Bale Mountains', 'Ethiopia', 'Oromia Highlands', 'Afro-alpine Sanetti Plateau, misty Harenna Cloud Forest, and sanctuary of the endemic Ethiopian wolf.', 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80'),
  ('Arba Minch & Omo Valley', 'Ethiopia', 'South Ethiopia', 'Twin Rift Valley lakes Abaya & Chamo, Nechisar Savannah, and rich southern Ethiopian cultural heritage.', 'https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?auto=format&fit=crop&w=1000&q=80');

-- 4. Ethiopian Tour Packages (prices in Ethiopian Birr - ETB)
INSERT INTO tour_packages (destination_id, title, description, price, duration_days, max_group_size, difficulty, is_active) VALUES
  (1, 'Lalibela Rock-Hewn Churches Tour', 'Guided journey through Bete Giyorgis, highland stone monasteries, traditional coffee ceremonies, and boutique hillside stays.', 18500.00, 4, 14, 'moderate', true),
  (2, 'Simien Mountains Summit Trek', 'Panoramic escarpment hiking, Gelada wildlife spotting, and cozy highland lodge accommodations near Sankaber and Geech.', 26500.00, 5, 12, 'challenging', true),
  (3, 'Danakil & Erta Ale Expedition', '4x4 desert expedition to Dallol hydrothermal fields, Lake Assale salt plains, and sunset crater rim camp at Erta Ale.', 34500.00, 4, 10, 'challenging', true),
  (4, 'Gondar Castles & Lake Tana Cruise', 'Explore Fasil Ghebbi royal palaces, Debre Berhan Selassie, private Lake Tana boat cruise, and Tissisat Blue Nile Falls.', 14500.00, 3, 16, 'easy', true),
  (5, 'Bale Mountains & Harenna Lodge Escape', 'Stay in an eco-lodge bordering Harenna Forest while tracking Ethiopian wolves across the Sanetti Plateau.', 22000.00, 4, 12, 'moderate', true),
  (6, 'Arba Minch Lakes & Cultural Discovery', 'Boat safari on Lake Chamo, panoramic Rift Valley resort stay, and respectful guided visits to Dorze and Konso villages.', 28900.00, 6, 15, 'easy', true);

-- 5. Tour Schedules (upcoming + past completed schedules across packages)
INSERT INTO tour_schedules (package_id, guide_id, start_date, end_date, available_seats) VALUES
  (1, 1, CURRENT_DATE + INTERVAL '14 days', CURRENT_DATE + INTERVAL '18 days', 12),
  (1, 1, CURRENT_DATE + INTERVAL '45 days', CURRENT_DATE + INTERVAL '49 days', 14),
  (2, 2, CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '15 days', 10),
  (3, 2, CURRENT_DATE + INTERVAL '21 days', CURRENT_DATE + INTERVAL '25 days', 8),
  (4, 1, CURRENT_DATE + INTERVAL '18 days', CURRENT_DATE + INTERVAL '21 days', 14),
  (5, 2, CURRENT_DATE + INTERVAL '25 days', CURRENT_DATE + INTERVAL '29 days', 12),
  (6, 1, CURRENT_DATE + INTERVAL '32 days', CURRENT_DATE + INTERVAL '38 days', 15),
  (1, 1, CURRENT_DATE - INTERVAL '20 days', CURRENT_DATE - INTERVAL '16 days', 10),
  (2, 2, CURRENT_DATE - INTERVAL '25 days', CURRENT_DATE - INTERVAL '20 days', 8),
  (3, 2, CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '26 days', 6),
  (4, 1, CURRENT_DATE - INTERVAL '18 days', CURRENT_DATE - INTERVAL '15 days', 12),
  (5, 2, CURRENT_DATE - INTERVAL '22 days', CURRENT_DATE - INTERVAL '18 days', 10),
  (6, 1, CURRENT_DATE - INTERVAL '28 days', CURRENT_DATE - INTERVAL '22 days', 11);

-- 6. Bookings (completed tours for all 6 packages + upcoming confirmed/pending)
INSERT INTO bookings (user_id, schedule_id, guests, total_price, status) VALUES
  (4, 8, 2, 37000.00, 'completed'),
  (5, 3, 2, 53000.00, 'confirmed'),
  (4, 1, 1, 18500.00, 'pending'),
  (4, 9, 2, 53000.00, 'completed'),
  (4, 10, 1, 34500.00, 'completed'),
  (4, 11, 2, 29000.00, 'completed'),
  (5, 12, 2, 44000.00, 'completed'),
  (4, 13, 1, 28900.00, 'completed');

-- 7. Payments
INSERT INTO payments (booking_id, amount, method, status, transaction_ref, paid_at) VALUES
  (1, 37000.00, 'card', 'paid', 'TXN-ETH-1001', now() - INTERVAL '25 days'),
  (2, 53000.00, 'bank_transfer', 'paid', 'TXN-ETH-1002', now() - INTERVAL '2 days'),
  (4, 53000.00, 'card', 'paid', 'TXN-ETH-1004', now() - INTERVAL '28 days'),
  (5, 34500.00, 'mobile_money', 'paid', 'TXN-ETH-1005', now() - INTERVAL '33 days'),
  (6, 29000.00, 'card', 'paid', 'TXN-ETH-1006', now() - INTERVAL '21 days'),
  (7, 44000.00, 'bank_transfer', 'paid', 'TXN-ETH-1007', now() - INTERVAL '25 days'),
  (8, 28900.00, 'mobile_money', 'paid', 'TXN-ETH-1008', now() - INTERVAL '31 days');

-- 8. Reviews (verified reviews across all 6 Ethiopian tour packages)
INSERT INTO reviews (user_id, package_id, rating, comment) VALUES
  (4, 1, 5, 'Unforgettable Ethiopian highlands journey! Selamawit shared deep history at Bete Giyorgis and the cliffside hotel was wonderful.'),
  (4, 2, 5, 'Breathtaking Simien escarpments and Gelada troops right near the mountain lodge. Dawit paced the trek brilliantly.'),
  (4, 3, 5, 'Watching the Erta Ale lava lake at sunset and the neon Dallol sulfur fields felt like another planet!'),
  (4, 4, 4, 'Gondar royal castles and the Lake Tana boat cruise to the island monasteries were serene and well organized.'),
  (5, 5, 5, 'Spotted Ethiopian wolves on the Sanetti Plateau and loved the peaceful Harenna Forest eco-lodge.'),
  (4, 6, 5, 'Lake Chamo boat safari and the welcoming Dorze cultural visit made Arba Minch a highlight of Ethiopia.');

-- 9. Ethiopian Hotels & Eco-Lodges (prices in ETB per night)
INSERT INTO hotels (destination_id, name, description, address, star_rating, price_per_night, total_rooms, amenities, image_url, is_active) VALUES
  (1, 'Lalibela Cliffside Eco-Lodge', 'Stone-built boutique suites overlooking the Lasta Mountains with traditional Ethiopian coffee service.', 'Lasta Ridge Road, Lalibela', 5, 5200.00, 14, 'Wi-Fi, Breakfast Included, Mountain View, Airport Shuttle', 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=85', true),
  (2, 'Simien Highland Mountain Lodge', 'Cozy high-altitude cabins at 3,200m offering dramatic escarpment sunsets and fireplace dining.', 'Buyit Ras, Simien Mountains', 4, 6400.00, 10, 'Fireplace, Full Board, Guided Walks, Solar Power', 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=85', true),
  (4, 'Kuriftu Waterfront Resort & Spa', 'Tranquil Lake Tana resort featuring private lakeside decks, spa rituals, and cultural cuisine.', 'Shum Abo Shore, Bahir Dar & Gondar', 5, 7800.00, 18, 'Pool, Spa, Lake View, Wi-Fi, Breakfast Included', 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=85', true),
  (5, 'Bale Mountain Harenna Lodge', 'Intimate eco-lodge nestled beside the misty Harenna Cloud Forest with wildlife guides.', 'Dinsho Road, Bale Mountains', 4, 5800.00, 12, 'Eco-Lodge, Wi-Fi, Horse Riding, Full Board', 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=85', true),
  (6, 'Arba Minch Paradise Rift Lodge', 'Panoramic hilltop chalets gazing over twin Rift Valley lakes Abaya and Chamo.', 'Nechisar Ridge, Arba Minch', 4, 4600.00, 16, 'Pool, Lake Panorama, Wi-Fi, Restaurant', 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=85', true),
  (3, 'Afar Oasis Desert Camp & Lodge', 'Air-conditioned desert lodge basecamp in Semera & Ahmed Ela for Danakil expeditions.', 'Semera Highway, Afar Region', 3, 3400.00, 12, 'A/C Rooms, 4x4 Staging, Breakfast & Dinner', 'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1200&q=85', true);

-- 10. Sample Hotel Reservation
INSERT INTO hotel_bookings (user_id, hotel_id, check_in, check_out, rooms, guests, total_price, status) VALUES
  (4, 1, CURRENT_DATE + INTERVAL '14 days', CURRENT_DATE + INTERVAL '17 days', 1, 2, 15600.00, 'confirmed');

-- 11. Ethiopian Transport & Transfer Routes (prices in ETB per passenger)
INSERT INTO transport_routes (destination_id, title, vehicle_type, origin, dropoff, price, capacity, departure_time, description, image_url, is_active) VALUES
  (1, 'Lalibela Airport 4x4 Shuttle', '4x4 Land Cruiser', 'Lalibela Airport (LLI)', 'Lalibela Town & Eco-Lodges', 1800.00, 6, 'Flight-Synced Transfers', 'Private 4x4 pickup from Lalibela Airport directly to your hotel or church circuit.', 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=85', true),
  (2, 'Gondar → Simien Sankaber 4x4 Transfer', '4x4 Land Cruiser', 'Gondar Airport / City', 'Simien National Park Gate', 4200.00, 5, '07:30 AM Daily', 'Rugged highland Land Cruiser equipped for Simien escarpment roads and park checkpoints.', 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1200&q=85', true),
  (3, 'Semera → Danakil Expedition Convoy', '4x4 Land Cruiser', 'Semera Airport (SZE)', 'Dallol & Erta Ale Basecamp', 6500.00, 4, '06:00 AM Daily', 'A/C twin-fuel desert 4x4 convoy with experienced Afar regional drivers.', 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85', true),
  (4, 'Addis Ababa → Bahir Dar & Gondar Coach', 'Luxury Coach', 'Addis Ababa (Meskel Sq)', 'Bahir Dar & Gondar', 3100.00, 24, '05:30 AM Daily', 'Comfortable reclining coach crossing the dramatic Blue Nile Gorge scenic highway.', 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=85', true),
  (5, 'Addis Ababa → Bale Mountains Minibus', 'Tourist Minibus', 'Bole Airport (ADD)', 'Dinsho & Harenna Lodge', 3800.00, 10, '07:00 AM Daily', 'Spacious air-conditioned minibus traveling along the Great Rift Valley lakes to Bale.', 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=85', true),
  (6, 'Arba Minch → Omo Valley Safari Transfer', '4x4 Land Cruiser', 'Arba Minch Airport (AMH)', 'Jinka & Turmi Villages', 5400.00, 6, '08:00 AM Daily', 'Dedicated Southern Ethiopia 4x4 safari transfer with local coordinator support.', 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=85', true);

-- 12. Sample Transport Booking
INSERT INTO transport_bookings (user_id, route_id, travel_date, passengers, pickup_location, total_price, status) VALUES
  (4, 1, CURRENT_DATE + INTERVAL '14 days', 2, 'Lalibela Airport Terminal', 3600.00, 'confirmed');

-- 13. Sample Saved Wishlist Favorites (Simien Mountains Trek & Lodge)
INSERT INTO wishlist_items (user_id, item_type, item_id) VALUES
  (4, 'package', 2),
  (4, 'hotel', 2)
ON CONFLICT (user_id, item_type, item_id) DO NOTHING;

-- 14. Sample Custom Private Tour Requests
INSERT INTO custom_tour_requests
  (user_id, destination_id, title, preferred_start, duration_days, guests, budget_etb, interests, notes, status, admin_quote_etb, admin_response, responded_at)
VALUES
  (4, 1, 'Private 6-Day Lalibela & Simien Photography Safari', CURRENT_DATE + INTERVAL '25 days', 6, 4, 85000.00, 'Cultural Heritage, Photography', 'Looking for an English/Amharic photography guide and private 4x4 transfers.', 'submitted', NULL, NULL, NULL),
  (5, 5, 'Bale Mountains & Harenna Forest Wildlife Retreat', CURRENT_DATE + INTERVAL '35 days', 4, 2, 52000.00, 'Wildlife & Nature, Highland Trekking', 'Prefer quiet mountain eco-lodge accommodation with Sanetti Plateau excursion.', 'quoted', 49500.00, 'Includes private 4x4, Bale eco-lodge full board, and wildlife ranger.', now());
