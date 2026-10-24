const sampleWatches = [
  { id: 1, brand: "Seiko", model: "Prospex Diver", movement: "Automatic", classification: "Dive", caseSize: 40, caseMaterial: "Stainless steel", bandMaterial: "Steel", dialColour: "Black", complication: "Date", year: 2022, condition: "Very good", price: 475 },
  { id: 2, brand: "Tissot", model: "PRX Powermatic 80", movement: "Automatic", classification: "Sport", caseSize: 40, caseMaterial: "Stainless steel", bandMaterial: "Steel", dialColour: "Blue", complication: "Date", year: 2023, condition: "Excellent", price: 590 },
  { id: 3, brand: "Citizen", model: "Eco-Drive Field", movement: "Quartz", classification: "Field", caseSize: 39, caseMaterial: "Titanium", bandMaterial: "Nylon", dialColour: "Green", complication: "Date", year: 2021, condition: "Good", price: 210 },
  { id: 4, brand: "Hamilton", model: "Khaki Field Mechanical", movement: "Manual", classification: "Field", caseSize: 38, caseMaterial: "Stainless steel", bandMaterial: "Canvas", dialColour: "Black", complication: "None", year: 2020, condition: "Very good", price: 395 },
  { id: 5, brand: "Orient", model: "Bambino Classic", movement: "Automatic", classification: "Dress", caseSize: 40, caseMaterial: "Stainless steel", bandMaterial: "Leather", dialColour: "Cream", complication: "Date", year: 2022, condition: "Excellent", price: 185 },
  { id: 6, brand: "Casio", model: "G-Shock 5600", movement: "Quartz", classification: "Sport", caseSize: 43, caseMaterial: "Resin", bandMaterial: "Resin", dialColour: "Black", complication: "Chronograph", year: 2024, condition: "Excellent", price: 75 }
];

const watches = [...sampleWatches, ...JSON.parse(localStorage.getItem("chronus-demo-watches") || "[]")];
JSON.parse(localStorage.getItem("chronus-demo-listings") || "[]").forEach((listing) => {
  const watch = watches.find((item) => item.id === listing.watchId);
  if (watch) watch.price = Number(listing.askingPrice);
});
const storageKeys = { user: "chronus-demo-user", wishlist: "chronus-demo-wishlist", cart: "chronus-demo-cart", collection: "chronus-demo-collection" };
const readList = (key) => JSON.parse(localStorage.getItem(key) || "[]");
const writeList = (key, values) => localStorage.setItem(key, JSON.stringify(values));
const currentUser = () => JSON.parse(localStorage.getItem(storageKeys.user) || "null");
const setStatus = (target, message) => { if (target) target.textContent = message; };
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

function watchCard(watch) {
  const saved = readList(storageKeys.wishlist).includes(watch.id);
  return `<article class="watch-card">
    <a class="watch-card-link" href="watch.html?id=${watch.id}">
      <span class="watch-placeholder" aria-hidden="true">${escapeHtml(watch.brand.slice(0, 1))}</span>
      <span class="watch-card-copy"><strong>${escapeHtml(watch.brand)} ${escapeHtml(watch.model)}</strong><span>${escapeHtml(watch.movement)} · ${escapeHtml(watch.classification)} · ${watch.caseSize} mm</span></span>
    </a>
    <span class="watch-price">${watch.price == null ? "No listing" : `$${watch.price}`}</span>
    <button class="small-button" type="button" data-wishlist="${watch.id}" aria-pressed="${saved}">${saved ? "Saved" : "Save"}</button>
    <a class="small-link" href="watch.html?id=${watch.id}">Details</a>
  </article>`;
}

function initCatalog() {
  const form = document.querySelector("#watch-filters");
  const results = document.querySelector("#watch-results");
  if (!form || !results) return;
  const fields = [
    ["brand-filter", "brand"],
    ["movement-filter", "movement"],
    ["type-filter", "classification"],
    ["case-material-filter", "caseMaterial"],
    ["band-material-filter", "bandMaterial"],
    ["dial-filter", "dialColour"],
    ["complication-filter", "complication"]
  ];
  fields.forEach(([id, property]) => {
    const select = document.getElementById(id);
    [...new Set(watches.map((watch) => watch[property]))].sort().forEach((value) => select.add(new Option(value, value)));
  });
  const render = () => {
    const values = new FormData(form);
    const query = values.get("search").trim().toLowerCase();
    let filtered = watches.filter((watch) => {
      const matchesSearch = `${watch.brand} ${watch.model}`.toLowerCase().includes(query);
      const minSize = Number(values.get("caseSizeMin")) || 0;
      const maxSize = Number(values.get("caseSizeMax")) || Infinity;
      return matchesSearch && (!values.get("brand") || watch.brand === values.get("brand")) && (!values.get("movement") || watch.movement === values.get("movement")) && (!values.get("classification") || watch.classification === values.get("classification")) && watch.caseSize >= minSize && watch.caseSize <= maxSize && (!values.get("caseMaterial") || watch.caseMaterial === values.get("caseMaterial")) && (!values.get("bandMaterial") || watch.bandMaterial === values.get("bandMaterial")) && (!values.get("dialColour") || watch.dialColour === values.get("dialColour")) && (!values.get("complication") || watch.complication === values.get("complication"));
    });
    const sortKey = values.get("sort");
    filtered.sort((first, second) => sortKey === "size" ? first.caseSize - second.caseSize : sortKey === "price" ? (first.price ?? Infinity) - (second.price ?? Infinity) : first[sortKey].localeCompare(second[sortKey]));
    document.querySelector("[data-result-count]").textContent = `${filtered.length} ${filtered.length === 1 ? "watch" : "watches"}`;
    results.innerHTML = filtered.length ? filtered.map(watchCard).join("") : "<p class='empty-state'>No watches match those filters.</p>";
    results.querySelectorAll("[data-wishlist]").forEach((button) => button.addEventListener("click", () => toggleWishlist(Number(button.dataset.wishlist))));
    updateCartCount();
  };
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  form.addEventListener("reset", () => requestAnimationFrame(render));
  render();
}

function requireDemoUser() {
  if (currentUser()) return true;
  const returnTo = `${location.pathname.split("/").pop()}${location.search}`;
  location.href = `login.html?returnTo=${encodeURIComponent(returnTo)}`;
  return false;
}

function toggleWishlist(id) {
  if (!requireDemoUser()) return;
  const wishlist = readList(storageKeys.wishlist);
  writeList(storageKeys.wishlist, wishlist.includes(id) ? wishlist.filter((item) => item !== id) : [...wishlist, id]);
  initCatalog();
}

function updateCartCount() {
  const count = readList(storageKeys.cart).length;
  document.querySelectorAll("[data-cart-count]").forEach((element) => { element.textContent = String(count); });
}

function initDetail() {
  const target = document.querySelector("#watch-detail");
  if (!target) return;
  const watch = watches.find((item) => item.id === Number(new URLSearchParams(location.search).get("id")));
  if (!watch) {
    target.innerHTML = "<h1>Watch not found</h1><a href='catalog.html'>Back to browse</a>";
    return;
  }
  target.innerHTML = `<a href="catalog.html">&lt; Back to watches</a><section class="detail-layout"><div class="detail-watch-placeholder">${escapeHtml(watch.brand)}</div><div><p class="eyebrow eyebrow-dark">${escapeHtml(watch.brand)}</p><h1>${escapeHtml(watch.model)}</h1><p>${escapeHtml(watch.condition)}${watch.year ? ` · ${watch.year}` : ""}</p><h2>Specifications</h2><dl class="spec-list"><div><dt>Movement</dt><dd>${escapeHtml(watch.movement)}</dd></div><div><dt>Type</dt><dd>${escapeHtml(watch.classification)}</dd></div><div><dt>Case size</dt><dd>${watch.caseSize} mm</dd></div><div><dt>Case material</dt><dd>${escapeHtml(watch.caseMaterial)}</dd></div><div><dt>Band material</dt><dd>${escapeHtml(watch.bandMaterial)}</dd></div><div><dt>Dial</dt><dd>${escapeHtml(watch.dialColour)}</dd></div><div><dt>Complication</dt><dd>${escapeHtml(watch.complication)}</dd></div></dl><p class="detail-price">${watch.price == null ? "No active demo listing" : `Demo listing: $${watch.price}`}</p><div class="detail-actions"><button class="wire-button" type="button" data-add-cart="${watch.id}" ${watch.price == null ? "disabled" : ""}>Add to cart</button><button class="wire-button" type="button" data-detail-save="${watch.id}" ${watch.price == null ? "disabled" : ""}>Save to wishlist</button></div><p class="form-status" id="detail-status" role="status"></p></div></section>`;
  target.querySelector("[data-add-cart]").addEventListener("click", () => {
    if (!requireDemoUser()) return;
    const cart = readList(storageKeys.cart);
    if (!cart.includes(watch.id)) writeList(storageKeys.cart, [...cart, watch.id]);
    setStatus(target.querySelector("#detail-status"), "Added to your demo cart.");
    updateCartCount();
  });
  target.querySelector("[data-detail-save]").addEventListener("click", () => {
    if (!requireDemoUser()) return;
    const wishlist = readList(storageKeys.wishlist);
    if (!wishlist.includes(watch.id)) writeList(storageKeys.wishlist, [...wishlist, watch.id]);
    setStatus(target.querySelector("#detail-status"), "Saved to your demo wishlist.");
  });
}

function initAccount() {
  const target = document.querySelector("#account-content");
  if (!target) return;
  const view = new URLSearchParams(location.search).get("view") || "collection";
  const user = currentUser();
  const authLink = document.querySelector("[data-auth-link]");
  if (user && authLink) {
    authLink.href = "#logout";
    authLink.textContent = `Log out (${user.displayName})`;
    authLink.addEventListener("click", (event) => { event.preventDefault(); localStorage.removeItem(storageKeys.user); location.reload(); });
  }
  const labels = { collection: "My collection", wishlist: "My wishlist", cart: "My cart", orders: "Order history" };
  const listKey = view === "wishlist" ? storageKeys.wishlist : view === "cart" ? storageKeys.cart : storageKeys.collection;
  let ids = view === "orders" ? readList("chronus-demo-orders") : readList(listKey);
  if (view === "collection" && !ids.length) ids = [1, 4];
  const items = ids.map((id) => watches.find((watch) => watch.id === id)).filter(Boolean);
  const orders = view === "orders" ? readList("chronus-demo-orders") : [];
  target.innerHTML = `<p class="eyebrow eyebrow-dark">Demo account</p><h1>${labels[view] || labels.collection}</h1><p class="section-note">${user ? `Signed in as ${escapeHtml(user.email)}.` : "This is a browser-only demo account view."}</p><div class="account-links"><a href="account.html?view=collection">Collection</a><a href="account.html?view=wishlist">Wishlist</a><a href="account.html?view=cart">Cart</a><a href="account.html?view=orders">Orders</a><a href="manage.html?mode=model">Add a model</a><a href="manage.html?mode=inventory">Add owned watch</a><a href="manage.html?mode=listing">Create a listing</a><a href="catalog.html">Browse watches</a></div>${view === "orders" ? `<div class="account-items">${orders.length ? orders.map((order) => `<article class="order-row"><strong>Order ${escapeHtml(order.number)}</strong><span>${order.items.length} items</span><span>$${order.total}</span></article>`).join("") : "<p class='empty-state'>No demo orders yet.</p>"}</div>` : `<div class="account-items">${items.length ? items.map(watchCard).join("") : "<p class='empty-state'>Nothing here yet. Browse watches to add something.</p>"}</div>`}${view === "cart" && items.length ? `<p><strong>Demo total: $${items.reduce((total, watch) => total + watch.price, 0)}</strong></p><button class="wire-button" type="button" id="checkout-button">Place demo order</button><p class="form-status" id="account-status" role="status"></p>` : ""}`;
  if (view === "cart" && items.length) target.querySelector("#checkout-button").addEventListener("click", () => {
    const total = items.reduce((sum, watch) => sum + watch.price, 0);
    const previousOrders = readList("chronus-demo-orders");
    previousOrders.unshift({ number: Date.now().toString().slice(-8), items: [...ids], total });
    writeList("chronus-demo-orders", previousOrders);
    writeList(storageKeys.cart, []);
    target.querySelector("#account-status").textContent = "Demo order placed. No payment or database transaction occurred.";
    setTimeout(() => location.reload(), 1200);
  });
  target.querySelectorAll("[data-wishlist]").forEach((button) => button.addEventListener("click", () => toggleWishlist(Number(button.dataset.wishlist))));
  updateCartCount();
}

function initManage() {
  const target = document.querySelector("#manage-content");
  if (!target) return;
  const mode = new URLSearchParams(location.search).get("mode") || "inventory";
  const modelMode = mode === "model";
  const inventoryMode = mode === "inventory";
  const title = modelMode ? "Add a watch model" : inventoryMode ? "Add a watch to my collection" : "Create a listing";
  const modelForm = `<form class="manage-form" id="manage-form"><label for="new-brand">Brand</label><input id="new-brand" name="brand" required><label for="new-model">Model</label><input id="new-model" name="model" required><label for="new-movement">Movement</label><select id="new-movement" name="movement"><option>Automatic</option><option>Quartz</option><option>Manual</option></select><label for="new-type">Classification</label><input id="new-type" name="classification" placeholder="Dive, dress, sport..." required><label for="new-size">Case size (mm)</label><input id="new-size" name="caseSize" type="number" min="1" step="0.1" required><label for="new-case-material">Case material</label><input id="new-case-material" name="caseMaterial"><label for="new-band-material">Band material</label><input id="new-band-material" name="bandMaterial"><label for="new-dial">Dial colour</label><input id="new-dial" name="dialColour"><label for="new-complication">Complication</label><input id="new-complication" name="complication" placeholder="Date, chronograph, GMT..."><button class="wire-button" type="submit">Save watch model</button></form>`;
  const inventoryForm = `<form class="manage-form" id="manage-form"><label for="model-choice">Watch model</label><select id="model-choice" name="watchId" required></select><label for="production-year">Production year</label><input id="production-year" name="year" type="number" min="1900" max="2026" value="2024" required><label for="condition">Condition</label><select id="condition" name="condition"><option>Excellent</option><option>Very good</option><option>Good</option><option>Fair</option></select><label for="serial">Serial number</label><input id="serial" name="serial" placeholder="Optional"><button class="wire-button" type="submit">Add to collection</button></form>`;
  const listingForm = `<form class="manage-form" id="manage-form"><label for="inventory-choice">Owned watch</label><select id="inventory-choice" name="watchId" required></select><label for="asking-price">Asking price ($)</label><input id="asking-price" name="price" type="number" min="1" step="0.01" required><button class="wire-button" type="submit">Create demo listing</button></form>`;
  target.innerHTML = `<a href="account.html?view=collection">&lt; Back to my collection</a><p class="eyebrow eyebrow-dark">Demo account</p><h1>${title}</h1><div class="account-links"><a href="manage.html?mode=model">Add model</a><a href="manage.html?mode=inventory">Add owned watch</a><a href="manage.html?mode=listing">Create listing</a></div><p class="section-note">Changes are saved only in this browser demo.</p>${modelMode ? modelForm : inventoryMode ? inventoryForm : listingForm}<p class="form-status" id="manage-status" role="status"></p>`;
  if (modelMode) {
    target.querySelector("#manage-form").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      const values = new FormData(event.currentTarget);
      const customWatches = JSON.parse(localStorage.getItem("chronus-demo-watches") || "[]");
      customWatches.push({ id: Date.now(), brand: values.get("brand"), model: values.get("model"), movement: values.get("movement"), classification: values.get("classification"), caseSize: Number(values.get("caseSize")), caseMaterial: values.get("caseMaterial") || "Not specified", bandMaterial: values.get("bandMaterial") || "Not specified", dialColour: values.get("dialColour") || "Not specified", complication: values.get("complication") || "None", year: null, condition: "Catalogue model", price: null });
      localStorage.setItem("chronus-demo-watches", JSON.stringify(customWatches));
      setStatus(target.querySelector("#manage-status"), "Watch model saved to the browser demo. You can now add an owned item of this model.");
    });
    return;
  }
  const select = target.querySelector("select");
  const options = inventoryMode ? watches : readList(storageKeys.collection).map((id) => watches.find((watch) => watch.id === id)).filter(Boolean);
  options.forEach((watch) => select.add(new Option(`${watch.brand} ${watch.model}`, String(watch.id))));
  if (!options.length) target.querySelector("#manage-status").textContent = "Add a watch to your collection before creating a listing.";
  target.querySelector("#manage-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!target.querySelector("#manage-form").reportValidity()) return;
    const values = new FormData(event.currentTarget);
    const watchId = Number(values.get("watchId"));
    if (inventoryMode) {
      const collection = readList(storageKeys.collection);
      if (!collection.includes(watchId)) writeList(storageKeys.collection, [...collection, watchId]);
      setStatus(target.querySelector("#manage-status"), "Watch added to your demo collection.");
    } else {
      const watch = watches.find((item) => item.id === watchId);
      const listings = readList("chronus-demo-listings");
      listings.push({ watchId, askingPrice: Number(values.get("price")) });
      writeList("chronus-demo-listings", listings);
      setStatus(target.querySelector("#manage-status"), `${watch.brand} ${watch.model} listed for $${values.get("price")} in the demo.`);
    }
  });
}

const loginForm = document.querySelector("#login-form");
if (loginForm) loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  const values = new FormData(loginForm);
  localStorage.setItem(storageKeys.user, JSON.stringify({ displayName: values.get("email").split("@")[0], email: values.get("email") }));
  const returnTo = new URLSearchParams(location.search).get("returnTo");
  location.href = returnTo || "account.html?view=collection";
});

const signupForm = document.querySelector("#signup-form");
if (signupForm) signupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!signupForm.reportValidity()) return;
  const values = new FormData(signupForm);
  localStorage.setItem(storageKeys.user, JSON.stringify({ displayName: values.get("displayName"), email: values.get("email") }));
  location.href = "account.html?view=collection";
});

document.querySelector("[data-password-help]")?.addEventListener("click", (event) => {
  event.preventDefault();
  setStatus(document.querySelector("#form-status"), "Password recovery is not part of this demo.");
});

initCatalog();
initDetail();
initAccount();
initManage();
updateCartCount();