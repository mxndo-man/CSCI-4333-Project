-- =====================================================================
-- Chronos.com — WATCH_MARKETPLACE schema (MySQL 8 / InnoDB)
-- 13 tables in three groups. Safe to re-run: drops tables first.
-- Works on MySQL 8 and TiDB Cloud (no triggers / stored procedures).
-- Based on dbProject/*.sql, plus users.role, listing.sellerId and
-- orders.status for Part C.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS WATCH_MARKETPLACE CHARACTER SET utf8mb4;
USE WATCH_MARKETPLACE;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS orderItem, orders, cartItem, cart, wishlistItem, listing,
  watchInventory, users, watchTypeComplication, watchType, complication, movement, brand;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- Catalog group
-- ---------------------------------------------------------------------
CREATE TABLE brand (
    brandId      INT AUTO_INCREMENT PRIMARY KEY,
    brandName    VARCHAR(100) NOT NULL UNIQUE,
    country      VARCHAR(100),
    foundedYear  SMALLINT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci; -- case-insensitive search on MySQL and TiDB

CREATE TABLE movement (
    movementId   INT AUTO_INCREMENT PRIMARY KEY,
    moveType     VARCHAR(50)  NOT NULL,   -- automatic, manual, quartz
    moveSubType  VARCHAR(100),            -- chronometer-certified, solar, ...
    UNIQUE (moveType, moveSubType)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE complication (
    complicationId   INT AUTO_INCREMENT PRIMARY KEY,
    complicationName VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE watchType (
    watchId         INT AUTO_INCREMENT PRIMARY KEY,
    brandId         INT NOT NULL,
    model           VARCHAR(100) NOT NULL,
    movementId      INT NOT NULL,
    classification  VARCHAR(50),           -- dive, dress, sport, field, pilot
    bandWidth       INT,                   -- mm
    caseSize        DECIMAL(4,1),          -- mm
    caseMaterial    VARCHAR(50),
    bandMaterial    VARCHAR(50),
    dialColour      VARCHAR(50),
    UNIQUE (brandId, model),
    --speed up catalogue joins and brand/movement filters
    INDEX idx_watchType_brand (brandId),
    INDEX idx_watchType_movement (movementId),
    FOREIGN KEY (brandId)    REFERENCES brand(brandId),
    FOREIGN KEY (movementId) REFERENCES movement(movementId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE watchTypeComplication (
    watchId         INT NOT NULL,
    complicationId  INT NOT NULL,
    PRIMARY KEY (watchId, complicationId),
    FOREIGN KEY (watchId)        REFERENCES watchType(watchId),
    FOREIGN KEY (complicationId) REFERENCES complication(complicationId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Users & inventory group
-- ---------------------------------------------------------------------
CREATE TABLE users (
    userId        INT AUTO_INCREMENT PRIMARY KEY,
    displayName   VARCHAR(25)  NOT NULL,
    userPassword  VARCHAR(255) NOT NULL,   -- scrypt hash, never plain text
    email         VARCHAR(255) NOT NULL UNIQUE,
    role          ENUM('user','admin') NOT NULL DEFAULT 'user',
    bankId        BIGINT,                  -- payout account; never sent to the browser
    street        VARCHAR(255),
    city          VARCHAR(100),
    province      VARCHAR(100),
    zip           VARCHAR(10),
    country       VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE watchInventory (
    inventoryId     INT AUTO_INCREMENT PRIMARY KEY,
    userId          INT NOT NULL,          -- current owner
    watchId         INT NOT NULL,          -- which model
    yearOfProd      SMALLINT,
    watchCondition  VARCHAR(50),           -- "condition" is reserved in MySQL
    serialNum       VARCHAR(50) NOT NULL UNIQUE,
    INDEX idx_watchInventory_owner_model (userId, watchId),
    FOREIGN KEY (userId)  REFERENCES users(userId),
    FOREIGN KEY (watchId) REFERENCES watchType(watchId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------
-- Marketplace & transactions group
-- ---------------------------------------------------------------------
CREATE TABLE listing (
    listingId     INT AUTO_INCREMENT PRIMARY KEY,
    inventoryId   INT NOT NULL,
    sellerId      INT NOT NULL,            -- owner at listing time (inventory owner changes on sale)
    askingPrice   DECIMAL(10,2) NOT NULL CHECK (askingPrice > 0),
    status        ENUM('active','sold','removed') NOT NULL DEFAULT 'active',
    listedAt      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_listing_status (status, listedAt),
    INDEX idx_listing_inventory_status (inventoryId, status),
    INDEX idx_listing_seller_status (sellerId, status),
    INDEX idx_listing_status_price (status, askingPrice),
    FOREIGN KEY (inventoryId) REFERENCES watchInventory(inventoryId),
    FOREIGN KEY (sellerId)    REFERENCES users(userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE wishlistItem (
    userId     INT NOT NULL,
    listingId  INT NOT NULL,
    addedAt    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (userId, listingId),
    INDEX idx_wishlist_listing (listingId),
    FOREIGN KEY (userId)    REFERENCES users(userId),
    FOREIGN KEY (listingId) REFERENCES listing(listingId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE cart (
    cartId  INT AUTO_INCREMENT PRIMARY KEY,
    userId  INT NOT NULL UNIQUE,
    FOREIGN KEY (userId) REFERENCES users(userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE cartItem (
    cartId     INT NOT NULL,
    listingId  INT NOT NULL,
    PRIMARY KEY (cartId, listingId),
    INDEX idx_cartItem_listing (listingId),
    FOREIGN KEY (cartId)    REFERENCES cart(cartId),
    FOREIGN KEY (listingId) REFERENCES listing(listingId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE orders (
    orderId       INT AUTO_INCREMENT PRIMARY KEY,
    userId        INT NOT NULL,
    confirmNum    BIGINT NOT NULL UNIQUE,
    confirmEmail  VARCHAR(255) NOT NULL,
    status        ENUM('placed','cancelled') NOT NULL DEFAULT 'placed',
    -- address copied at checkout so later profile edits don't change old orders
    shipStreet    VARCHAR(255) NOT NULL,
    shipCity      VARCHAR(100) NOT NULL,
    shipProvince  VARCHAR(100),
    shipZip       VARCHAR(10),
    shipCountry   VARCHAR(100) NOT NULL,
    createdAt     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_orders_user_created (userId, createdAt),
    FOREIGN KEY (userId) REFERENCES users(userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE orderItem (
    orderId    INT NOT NULL,
    listingId  INT NOT NULL UNIQUE,        -- a listing can only be sold once
    salePrice  DECIMAL(10,2) NOT NULL,     -- price at time of sale
    PRIMARY KEY (orderId, listingId),
    FOREIGN KEY (orderId)   REFERENCES orders(orderId),
    FOREIGN KEY (listingId) REFERENCES listing(listingId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
