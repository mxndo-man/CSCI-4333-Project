-- =====================================================================
-- Chronos.com — demo data for WATCH_MARKETPLACE (run after schema.sql)
-- All demo accounts use the password:  Chronos#2026   (see DEMO_CREDENTIALS.md)
-- Hashes are scrypt, same format as src/server/modules/auth.ts.
-- Re-running schema.sql + seed.sql resets the database to this state.
-- =====================================================================
USE WATCH_MARKETPLACE;

-- ---------- Catalog ----------
INSERT INTO brand (brandId, brandName, country, foundedYear) VALUES
 (1, 'Rolex',    'Switzerland',   1905),
 (2, 'Omega',    'Switzerland',   1848),
 (3, 'Seiko',    'Japan',         1881),
 (4, 'Tudor',    'Switzerland',   1926),
 (5, 'Tissot',   'Switzerland',   1853),
 (6, 'Hamilton', 'United States', 1892),
 (7, 'Casio',    'Japan',         1946),
 (8, 'Citizen',  'Japan',         1918),
 (9, 'Orient',   'Japan',         1950);

INSERT INTO movement (movementId, moveType, moveSubType) VALUES
 (1, 'Automatic', 'Standard'),
 (2, 'Automatic', 'COSC Chronometer'),
 (3, 'Automatic', 'Master Chronometer'),
 (4, 'Manual',    'Standard'),
 (5, 'Manual',    'Master Chronometer'),
 (6, 'Quartz',    'Standard'),
 (7, 'Quartz',    'Solar');

INSERT INTO complication (complicationId, complicationName) VALUES
 (1, 'Date'), (2, 'Day'), (3, 'Chronograph'), (4, 'GMT'), (5, 'Tachymeter'), (6, 'Dive Bezel');

INSERT INTO watchType (watchId, brandId, model, movementId, classification, bandWidth, caseSize, caseMaterial, bandMaterial, dialColour) VALUES
 (1,  1, 'Submariner Date 126610LN',        2, 'Dive',  20, 41.0, 'Oystersteel',     'Oystersteel',   'Black'),
 (2,  1, 'Datejust 41',                     2, 'Dress', 21, 41.0, 'Stainless Steel', 'Jubilee Steel', 'Blue'),
 (3,  1, 'GMT-Master II "Batman"',          2, 'Sport', 20, 40.0, 'Oystersteel',     'Oystersteel',   'Black'),
 (4,  2, 'Speedmaster Professional Moonwatch', 5, 'Sport', 20, 42.0, 'Stainless Steel', 'Stainless Steel', 'Black'),
 (5,  2, 'Seamaster Diver 300M',            3, 'Dive',  20, 42.0, 'Stainless Steel', 'Stainless Steel', 'Blue'),
 (6,  3, 'Prospex SPB143',                  1, 'Dive',  20, 40.0, 'Stainless Steel', 'Stainless Steel', 'Grey'),
 (7,  3, '5 Sports SRPD55',                 1, 'Sport', 22, 42.5, 'Stainless Steel', 'Nylon',         'Black'),
 (8,  4, 'Black Bay Fifty-Eight',           2, 'Dive',  20, 39.0, 'Stainless Steel', 'Stainless Steel', 'Black'),
 (9,  4, 'Black Bay GMT',                   2, 'Sport', 22, 41.0, 'Stainless Steel', 'Stainless Steel', 'Black'),
 (10, 5, 'PRX Powermatic 80',               1, 'Sport', 12, 40.0, 'Stainless Steel', 'Stainless Steel', 'Blue'),
 (11, 6, 'Khaki Field Mechanical',          4, 'Field', 20, 38.0, 'Stainless Steel', 'Canvas',        'Black'),
 (12, 7, 'G-Shock DW-5600',                 6, 'Sport', 16, 42.8, 'Resin',           'Resin',         'Black'),
 (13, 8, 'Promaster Diver BN0150',          7, 'Dive',  20, 44.0, 'Stainless Steel', 'Polyurethane',  'Black'),
 (14, 9, 'Bambino Version 2',               1, 'Dress', 21, 40.5, 'Stainless Steel', 'Leather',       'Cream');

INSERT INTO watchTypeComplication (watchId, complicationId) VALUES
 (1,1),(1,6), (2,1), (3,1),(3,4), (4,3),(4,5), (5,1),(5,6), (6,1),(6,6), (7,1),(7,2),
 (8,6), (9,1),(9,4), (10,1), (12,3), (13,1),(13,6);

-- ---------- Users (password for all: Chronos#2026) ----------
INSERT INTO users (userId, displayName, userPassword, email, role, bankId, street, city, province, zip, country) VALUES
 (1, 'Theodore', 'scrypt$05NhDTwxWB+hiIoOPLVxWw==$1QL3WvPFVk1/k93l5Lc34F8w07RrNu9A9HJEfYJDw3HC76ltVNzD9Dxj8vJUsucwGXAhKA720lsa377SZVGH6w==',
     'theodore@chronos-demo.com', 'user', NULL, '1201 W University Dr', 'Edinburg', 'TX', '78539', 'United States'),
 (2, 'Samuel', 'scrypt$aE9DWRhZ1LmvYoPbW4sFkA==$y5giV/qNDYEm3cMIGqrFejhHf60KcjURcvo+os0i71/9eKoPNpxK56LdyOhRR61BY8XuLJg3oR/ctUTc5Qukyw==',
     'samuel@chronos-demo.com', 'user', 402118765532, '800 Bagby St', 'Houston', 'TX', '77002', 'United States'),
 (3, 'Jasmine', 'scrypt$+tJfNK04piO9dZBal0W8OA==$hktO0RhglTitFJgUxyzoHY+fePltKaJScDaUin3j0ybRMI2zTmdvQg76ddC3aXekbI0xPvVXaUh2phkLUEHlhQ==',
     'jasmine@chronos-demo.com', 'user', NULL, '1 W University Blvd', 'Brownsville', 'TX', '78520', 'United States'),
 (4, 'Admin', 'scrypt$7NJH/QKH6nGTqK1RudzgjQ==$hvlhtOmguOZZ/bHG9myGwYPRrDctVYdexhv4jrngd0HRPx7YzT3wSIr/+G3xx3OyNCLB51Qq6Ow1mAVlTpNUNA==',
     'admin@chronos-demo.com', 'admin', NULL, NULL, NULL, NULL, NULL, NULL),
 (5, 'Marcus Time Co.', 'scrypt$LWTnubf313aUc2sncAlZbw==$eG9XzJ3g9yrwRwKg9sfqaz3oVCvEW5n6nj+DEhhTqRE9DvjzK0cy/8qs61WbxwOtkxKKs6aUfZDtSre3zLDO2g==',
     'marcus@chronos-demo.com', 'user', 550019283746, '300 Alamo Plaza', 'San Antonio', 'TX', '78205', 'United States'),
 (6, 'Elena', 'scrypt$igXrZnestfgsGAaErrXtyw==$gHJ2dX9aq3nNA+1fxkcV9w3sy8tUBH/l/9kNbYfhLQgcdonAdZKK2gAkhBXUTA62ASMrSsmH16W67ZDQ37NYFA==',
     'elena@chronos-demo.com', 'user', 661200457788, '100 Congress Ave', 'Austin', 'TX', '78701', 'United States');

INSERT INTO cart (cartId, userId) VALUES (1,1),(2,2),(3,3),(4,4),(5,5),(6,6);

-- ---------- Inventory (current owners) ----------
INSERT INTO watchInventory (inventoryId, userId, watchId, yearOfProd, watchCondition, serialNum) VALUES
 -- Samuel (flipper)
 (1,  2, 6,  2021, 'Excellent', 'SPB143-210455'),
 (2,  2, 8,  2020, 'Very Good', 'M79030N-8812'),
 (3,  2, 4,  2019, 'Excellent', 'OM-311-71928'),     -- bought from Marcus (order 1)
 (4,  2, 10, 2022, 'Like New',  'T137-407-55120'),   -- bought from Elena (order 2), relisted higher
 (5,  2, 7,  2020, 'Good',      'SRPD55-0093321'),
 -- Jasmine (inherited from her grandpa, ready to list)
 (6,  3, 2,  2017, 'Very Good', 'RLX-126334-7X21'),
 (7,  3, 5,  2001, 'Good',      'OM-2531-80-55613'),
 (8,  3, 11, 1985, 'Fair',      'HAM-8441-1985'),
 (9,  3, 14, 2015, 'Good',      'FAC00005W-2209'),
 -- Marcus (dealer)
 (10, 5, 1,  2021, 'Excellent', 'RLX-126610-Q8K2'),
 (11, 5, 3,  2022, 'Like New',  'RLX-126710-Z4P9'),
 (12, 5, 12, 2023, 'New',       'CASIO-3229-11873'),
 -- Elena
 (13, 6, 9,  2021, 'Excellent', 'M79830RB-4471'),
 (14, 6, 13, 2022, 'Very Good', 'BN0150-28E-7710'),
 -- Theodore (collector)
 (15, 1, 5,  2018, 'Excellent', 'OM-210-30-99184');

-- ---------- Listings ----------
INSERT INTO listing (listingId, inventoryId, sellerId, askingPrice, status, listedAt) VALUES
 (10, 3,  5, 5200.00,  'sold',    '2026-08-01 10:00:00'),
 (11, 4,  6, 520.00,   'sold',    '2026-08-20 09:30:00'),
 (12, 12, 5, 95.00,    'removed', '2026-09-01 12:00:00'),
 (1,  1,  2, 950.00,   'active',  '2026-10-02 14:10:00'),
 (2,  2,  2, 3400.00,  'active',  '2026-10-05 16:45:00'),
 (3,  4,  2, 725.00,   'active',  '2026-10-20 11:20:00'),
 (4,  9,  3, 160.00,   'active',  '2026-11-01 08:15:00'),
 (5,  10, 5, 13500.00, 'active',  '2026-11-03 13:00:00'),
 (6,  11, 5, 18900.00, 'active',  '2026-11-08 10:30:00'),
 (7,  12, 5, 85.00,    'active',  '2026-11-12 17:05:00'),
 (8,  13, 6, 3650.00,  'active',  '2026-11-15 09:00:00'),
 (9,  14, 6, 240.00,   'active',  '2026-11-20 15:40:00');

-- ---------- Theodore's wishlist and cart ----------
INSERT INTO wishlistItem (userId, listingId, addedAt) VALUES
 (1, 5, '2026-11-04 20:00:00'), (1, 6, '2026-11-09 21:15:00'), (1, 8, '2026-11-16 19:30:00'), (1, 1, '2026-11-18 22:05:00');
INSERT INTO cartItem (cartId, listingId) VALUES (1, 9);

-- ---------- Samuel's past orders ----------
INSERT INTO orders (orderId, userId, confirmNum, confirmEmail, status, shipStreet, shipCity, shipProvince, shipZip, shipCountry, createdAt) VALUES
 (1, 2, 482915736201, 'samuel@chronos-demo.com', 'placed', '800 Bagby St', 'Houston', 'TX', '77002', 'United States', '2026-08-14 18:22:00'),
 (2, 2, 739204615883, 'samuel@chronos-demo.com', 'placed', '800 Bagby St', 'Houston', 'TX', '77002', 'United States', '2026-09-02 12:05:00');
INSERT INTO orderItem (orderId, listingId, salePrice) VALUES (1, 10, 5200.00), (2, 11, 520.00);
