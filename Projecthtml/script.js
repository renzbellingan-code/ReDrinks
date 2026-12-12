// =============== PRODUCTS (read from the HTML cards) ===============
const products = [];
document.querySelectorAll(".card").forEach(card => {
  products.push({
    id: Number(card.dataset.id),
    name: card.dataset.name,
    price: Number(card.dataset.price),
    image: card.dataset.image
  });
});

const peso = n => "₱" + n.toLocaleString("en-PH");
const $ = id => document.getElementById(id);

// Hide broken pictures' ugly icon (keeps layout)
function fixImages(root) {
  root.querySelectorAll("img").forEach(img => {
    img.onerror = () => { img.classList.add("noimg"); img.removeAttribute("alt"); };
  });
}
fixImages(document);

// =============== STORAGE HELPERS ===============
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; }
  catch (e) { return fallback; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

// =============== ACCOUNTS ===============
// School-project login: accounts are saved in this browser (localStorage).
// A real website would check passwords on a server.
function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return String(h);
}

let users = load("redrinks-users", {});          // { username: {name, pass} }
let currentUser = load("redrinks-session", null); // username or null
if (currentUser && !users[currentUser]) currentUser = null;

let cart = [];
const cartKey = () => "redrinks-cart-" + currentUser;

function loadCart() {
  cart = currentUser ? load(cartKey(), []) : [];
}
function saveCart() {
  if (currentUser) store(cartKey(), cart);
}

// =============== LOGIN MODAL ===============
let mode = "login";
let afterLogin = null; // what to do once the user logs in (e.g. add the drink they clicked)

function setMode(m) {
  mode = m;
  const signup = m === "signup";
  $("tabLogin").classList.toggle("active", !signup);
  $("tabSignup").classList.toggle("active", signup);
  $("signupOnly").hidden = !signup;
  $("authTitle").textContent = signup ? "Create your account" : "Log in to order";
  $("authSubmit").textContent = signup ? "Sign up" : "Log in";
  $("password").autocomplete = signup ? "new-password" : "current-password";
  $("authError").textContent = "";
}

function openAuth(note, next) {
  afterLogin = next || null;
  $("authNote").textContent = note || "Log in or create an account to add drinks and check out.";
  setMode("login");
  $("authModal").classList.add("open");
  $("username").focus();
}
function closeAuth() {
  $("authModal").classList.remove("open");
  afterLogin = null;
  ["fullName", "username", "password"].forEach(id => $(id).value = "");
  $("authError").textContent = "";
}

function submitAuth() {
  const username = $("username").value.trim().toLowerCase();
  const password = $("password").value;
  const err = msg => { $("authError").textContent = msg; };

  if (!username || !password) return err("Enter your username and password.");

  if (mode === "signup") {
    const name = $("fullName").value.trim();
    if (!name) return err("Enter your full name.");
    if (username.length < 3) return err("Username must be at least 3 characters.");
    if (password.length < 4) return err("Password must be at least 4 characters.");
    if (users[username]) return err("That username is taken. Try another one.");
    users[username] = { name: name, pass: hash(password) };
    store("redrinks-users", users);
  } else {
    const u = users[username];
    if (!u || u.pass !== hash(password)) return err("Wrong username or password.");
  }

  currentUser = username;
  store("redrinks-session", currentUser);
  const next = afterLogin;
  closeAuth();
  loadCart();
  updateAuthUI();
  renderCart();
  toast("Welcome, " + users[username].name + "!");
  if (next) next();
}

function logout() {
  currentUser = null;
  store("redrinks-session", null);
  cart = [];
  updateAuthUI();
  renderCart();
  $("panel").classList.remove("open");
  toast("You have been logged out.");
}

function updateAuthUI() {
  const on = !!currentUser;
  $("authBtn").textContent = on ? "Log out" : "Log in";
  $("hello").textContent = on ? "Hi, " + users[currentUser].name : "";
  $("who").innerHTML = on ? "Ordering as <b>" + users[currentUser].name + "</b>" : "";
}

// Run an action only if logged in; otherwise ask to log in first
function requireLogin(note, action) {
  if (currentUser) { action(); return; }
  openAuth(note, action);
}

// =============== CART ===============
function addToCart(id) {
  const item = cart.find(i => i.id === id);
  if (item) item.qty++;
  else cart.push({ id: id, qty: 1 });
  saveCart();
  renderCart();
  toast(products.find(p => p.id === id).name + " added to cart");
}

function changeQty(id, amount) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += amount;
  if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
  saveCart();
  renderCart();
}

function removeItem(id) {
  cart = cart.filter(i => i.id !== id);
  saveCart();
  renderCart();
}

function renderCart() {
  let total = 0, count = 0;
  const html = cart.map(c => {
    const p = products.find(x => x.id === c.id);
    if (!p) return "";
    total += p.price * c.qty;
    count += c.qty;
    return `<div class="row">
      <img class="cart-img" src="${p.image}" alt="${p.name}">
      <div class="info">${p.name}<br><small>${peso(p.price)} each</small></div>
      <div class="qty">
        <button onclick="changeQty(${p.id},-1)" aria-label="Decrease">−</button>
        <span>${c.qty}</span>
        <button onclick="changeQty(${p.id},1)" aria-label="Increase">+</button>
      </div>
      <button class="rm" onclick="removeItem(${p.id})" aria-label="Remove">🗑</button>
    </div>`;
  }).join("");

  $("items").innerHTML = html || '<p class="empty">Your cart is empty.</p>';
  fixImages($("items"));
  $("total").textContent = peso(total);
  $("count").textContent = count;
}

function toast(msg, ms = 1800) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), ms);
}

// =============== EVENTS ===============
// Add to Cart (login required)
document.querySelectorAll(".card .add").forEach(btn => {
  btn.onclick = () => {
    const id = Number(btn.closest(".card").dataset.id);
    requireLogin("Log in or sign up to add drinks to your cart.", () => addToCart(id));
  };
});

// Open / close cart (login required to open)
$("openCart").onclick = () => requireLogin("Log in to view your cart.", () => $("panel").classList.add("open"));
$("closeCart").onclick = () => $("panel").classList.remove("open");

// Log in / out button
$("authBtn").onclick = () => currentUser ? logout() : openAuth();

// Modal controls
$("tabLogin").onclick = () => setMode("login");
$("tabSignup").onclick = () => setMode("signup");
$("authSubmit").onclick = submitAuth;
$("authClose").onclick = closeAuth;
$("authModal").onclick = e => { if (e.target === $("authModal")) closeAuth(); };
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeAuth();
  if (e.key === "Enter" && $("authModal").classList.contains("open")) submitAuth();
});

// Checkout
$("checkout").onclick = () => {
  if (!currentUser) { openAuth("Log in to place your order."); return; }
  if (cart.length === 0) { toast("Your cart is empty."); return; }

  let total = 0;
  cart.forEach(c => {
    const p = products.find(x => x.id === c.id);
    if (p) total += p.price * c.qty;
  });

  // Save the order under this user
  const key = "redrinks-orders-" + currentUser;
  const orders = load(key, []);
  orders.push({ date: new Date().toISOString(), items: cart, total: total });
  store(key, orders);

  toast("Thank you, " + users[currentUser].name + "! Your order of " + peso(total) + " was placed.", 3500);

  cart = [];
  saveCart();
  renderCart();
  $("panel").classList.remove("open");
};

// =============== START ===============
loadCart();
updateAuthUI();
renderCart();
