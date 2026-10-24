# 6.1.3 User Interface Module

## Module Description

The User Interface (UI) module presents Chronus information to users through web pages and collects their input through forms, buttons, search fields, and other controls. Users can search, filter, and sort watches by attributes such as brand, model, movement, classification, case size, materials, dial colour, and complications. The UI sends requests to the Data Processing module and displays the results returned by that module.

The UI does not access the datastore directly. All database reads and changes are handled by the Data Processing module, which validates requests, communicates with the datastore, and returns data or a status message to the UI.

The client interface uses HTML for page structure, CSS for presentation, and JavaScript for form behavior and HTTP requests to the Data Processing module. The current prototype contains three static pages: Home, Browse Watches, and Login. The complete planned interface contains 12 pages, organized into the 10 design sections below. Guests may browse public watch information; an account is required for personal collection, wishlist, selling, and ordering features.

The function names below describe the planned UI-to-Data-Processing operations. They are interface descriptions, not implemented backend functions. The page diagrams are not included in this section and will be added separately.

## Page Designs

### 6.1.3.1 Home Page

**Name:** `index.html`  
**Detailed description:** The entry page for Chronus. It introduces the watch database and lets users continue to browse watches or sign in.  
**Input variable:** None.

**Output parameters:**

| Description | Type |
|---|---|
| Browse Watches link selection | Navigation action |
| Login link selection | Navigation action |

**Functions called:** None.  
**Link to:** Browse Watches, Login.

### 6.1.3.2 Browse Watches Page

**Name:** `catalog.html`  
**Detailed description:** Displays public watch results. Guests and signed-in users can search by brand or model, filter by watch attributes, and sort the results.  
**Input variable:** Optional search text, filter selections, and sort order supplied by the user.

**Output parameters:**

| Description | Type |
|---|---|
| Search text | String |
| Brand, movement, and classification filters | String or identifier |
| Case-size range and material filters | Number range and String |
| Sort field and direction | String and String |
| Matching watch/listing results | List of records |

**Functions called:** `getFilterOptions()`, `searchWatches(searchText, filters, sortOrder)`.  
**Link to:** Home, Watch Details, Login.

### 6.1.3.3 Watch Details Page

**Name:** `watch-details.html`  
**Detailed description:** Displays the selected model's specifications and its active sale listings. A signed-in user can save a listing to a wishlist or add it to a cart.  
**Input variable:** `watchId` from the selected result; `listingId` for listing-specific actions; authenticated user context for account actions.

**Output parameters:**

| Description | Type |
|---|---|
| Watch model and specification details | Record |
| Complications | List of strings |
| Active listings and asking prices | List of records |
| Save to Wishlist or Add to Cart selection | Action and listing identifier |

**Functions called:** `getWatchDetails(watchId)`, `addToWishlist(userId, listingId)`, `addToCart(userId, listingId)`.  
**Link to:** Browse Watches, Wishlist, Cart, Login.

### 6.1.3.4 Login Page

**Name:** `login.html`  
**Detailed description:** Lets a registered user authenticate and access account-only features. Displays an error if the credentials are invalid.  
**Input variable:** None. The user enters credentials on the page.

**Output parameters:**

| Description | Type |
|---|---|
| Email | String |
| Password | String |
| Authentication result | Status and message |

**Functions called:** `signIn(email, password)`.  
**Link to:** Home, Browse Watches, Sign Up, My Collection.

### 6.1.3.5 Sign Up Page

**Name:** `signup.html`  
**Detailed description:** Collects the information needed to register a Chronus user account. Passwords are sent to the Data Processing module for secure handling and are not stored by the UI.  
**Input variable:** None. The user enters account information on the page.

**Output parameters:**

| Description | Type |
|---|---|
| Display name | String |
| Email | String |
| Password | String |
| Address fields (street, city, province, ZIP, country) | Strings |
| Registration result | Status and message |

**Functions called:** `registerUser(registrationData)`.  
**Link to:** Home, Login.

### 6.1.3.6 My Collection Page

**Name:** `my-collection.html`  
**Detailed description:** Shows the signed-in user's physical watches, including model, production year, condition, and available management actions.  
**Input variable:** Authenticated user context; optional selected inventory identifier.

**Output parameters:**

| Description | Type |
|---|---|
| User's inventory records | List of records |
| Selected inventory item | Inventory identifier |
| Add Watch or Create Listing selection | Navigation/action |

**Functions called:** `getUserInventory(userId)`.  
**Link to:** Home, Browse Watches, Add Watch, Create Listing, Watch Details.

### 6.1.3.7 Add Watch Page

**Name:** `add-watch.html`  
**Detailed description:** Lets a signed-in user either create a watch model in the catalogue or add an owned physical watch to their collection. These are separate form choices: a model describes a watch design, while an inventory item describes one physical watch owned by a user.  
**Input variable:** Authenticated user context; for a new model, selected brand and movement; for an inventory item, selected `watchId`.

**Output parameters:**

| Description | Type |
|---|---|
| New model fields (brand, model, movement, classification, size, materials, dial colour) | Strings, numbers, and identifiers |
| Complications for new model | List of identifiers |
| Existing watch model selection | Integer identifier |
| Production year, condition, and serial number for owned item | Integer and strings |
| New model or inventory record result | Record or status/message |

**Functions called:** `getWatchFormOptions()`, `createWatchModel(modelData, complicationIds)`, `addInventoryItem(userId, inventoryData)`.  
**Link to:** My Collection, Browse Watches, Create Listing.

### 6.1.3.8 Create Listing Page

**Name:** `create-listing.html`  
**Detailed description:** Lets a signed-in user offer one of their owned watches for sale by selecting an inventory item and entering an asking price.  
**Input variable:** Authenticated user context; selected `inventoryId`.

**Output parameters:**

| Description | Type |
|---|---|
| Inventory item to list | Integer identifier |
| Asking price | Decimal number |
| Listing creation result | Status and message |

**Functions called:** `getUserInventory(userId)`, `createListing(inventoryId, askingPrice)`.  
**Link to:** My Collection, Browse Watches, Watch Details.

### 6.1.3.9 Wishlist and Cart Pages

**Name:** `wishlist.html`, `cart.html`  
**Detailed description:** The Wishlist page displays listings saved by the signed-in user. The Cart page displays listings selected for purchase and lets the user remove items or continue to checkout.  
**Input variable:** Authenticated user context; selected `listingId` for an item action.

**Output parameters:**

| Description | Type |
|---|---|
| Saved wishlist listings | List of records |
| Cart listings and asking prices | List of records |
| Remove, move, or checkout selection | Action and listing identifier |

**Functions called:** `getWishlist(userId)`, `removeFromWishlist(userId, listingId)`, `getCart(userId)`, `removeCartItem(userId, listingId)`.  
**Link to:** Browse Watches, Watch Details, Cart, Checkout, Login.

### 6.1.3.10 Checkout and Order History Pages

**Name:** `checkout.html`, `order-history.html`  
**Detailed description:** Checkout confirms the cart and collects the shipping/contact fields required to place an order. Order History displays the signed-in user's previous orders and confirmation numbers.  
**Input variable:** Authenticated user context; cart contents; checkout address and confirmation; selected `orderId` for order details.

**Output parameters:**

| Description | Type |
|---|---|
| Confirmation email and shipping address | Strings |
| Order submission result and confirmation number | Status and string (BIGINT value) |
| User's previous orders and order items | List of records |

**Functions called:** `getCart(userId)`, `placeOrder(userId, checkoutData)`, `getOrderHistory(userId)`, `getOrderDetails(orderId)`.  
**Link to:** Cart, Browse Watches, Watch Details, Order History, Home.

## Guest Access and Data Flow

Guests can open Home, Browse Watches, and Watch Details. Actions that require an account, such as saving a listing, managing a collection, creating a listing, or ordering, direct the guest to Login. After a successful login, the application can return the user to the page where the action began.

For each search or account operation, the UI submits the listed parameters to the Data Processing module. That module checks the request, accesses or updates the datastore, and returns results or a status message. The UI displays the response and does not issue SQL or connect to the datastore directly.