const MAX_PER_ITEM = 5;
const MAX_TICKETS = 4;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const $ = id => document.getElementById(id);
const money = n => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function esc(text) { const d = document.createElement("div"); d.textContent = text; return d.innerHTML; }
function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function scrollToEl(el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); }

function showErrors(errBox, okBox, errors) {
  okBox.hidden = true;
  errBox.innerHTML = "<strong>Please fix the following:</strong><ul>" + errors.map(e => "<li>" + esc(e) + "</li>").join("") + "</ul>";
  errBox.hidden = false;
  errBox.scrollIntoView({ behavior: "smooth", block: "center" });
}
function clearErrors(errBox, form) {
  errBox.hidden = true; errBox.innerHTML = "";
  if (form) form.querySelectorAll(".invalid").forEach(el => el.classList.remove("invalid"));
}
function markInvalid(...els) { els.forEach(el => el && el.classList.add("invalid")); }

const navToggle = $("navToggle"), siteNav = $("siteNav");
navToggle.addEventListener("click", () => {
  const open = siteNav.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(open));
});
siteNav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { siteNav.classList.remove("open"); navToggle.setAttribute("aria-expanded", "false"); }));

const navLinks = siteNav.querySelectorAll("a");
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) navLinks.forEach(a => a.classList.toggle("active", a.dataset.section === entry.target.id));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
["home", "tour", "merch", "tickets"].forEach(id => observer.observe($(id)));

const tShow = $("tShow");
const shows = {};
document.querySelectorAll(".show").forEach(el => {
  const d = el.dataset;
  shows[d.id] = d.city + ", " + d.country + " (" + formatDate(d.date) + ")";
  tShow.add(new Option(shows[d.id], d.id));
  el.querySelector(".select-show").addEventListener("click", () => {
    tShow.value = d.id;
    scrollToEl($("tickets"));
    setTimeout(() => $("tName").focus({ preventScroll: true }), 700);
  });
});

const products = {};
const mProduct = $("mProduct"), mQty = $("mQty");
document.querySelectorAll(".product").forEach(el => {
  const d = el.dataset;
  products[d.id] = { name: d.name, price: Number(d.price) };
  mProduct.add(new Option(d.name + " (" + money(d.price) + ")", d.id));
  el.querySelector(".request-btn").addEventListener("click", () => {
    mProduct.value = d.id; mQty.value = 1;
    clearErrors($("merchError"), $("merchForm"));
    if (addItem(d.id, 1)) scrollToEl($("merchRequest"));
  });
});

const request = {};
const merchError = $("merchError"), merchSuccess = $("merchSuccess"), merchForm = $("merchForm");

function requestTotal() { return Object.keys(request).reduce((sum, id) => sum + request[id] * products[id].price, 0); }

function renderRequest() {
  const ids = Object.keys(request);
  $("requestList").innerHTML = ids.length === 0
    ? '<li class="empty">Nothing here yet. Pick an item and tap ADD TO MY REQUEST.</li>'
    : ids.map(id => {
        const p = products[id], q = request[id];
        return '<li><span><strong>' + esc(p.name) + '</strong></span><span>' + money(p.price * q) + '</span>' +
          '<span class="line-ctrl"><button type="button" data-act="dec" data-id="' + id + '" aria-label="Decrease ' + esc(p.name) + '">−</button>' +
          '<span>' + q + '</span>' +
          '<button type="button" data-act="inc" data-id="' + id + '" aria-label="Increase ' + esc(p.name) + '">+</button>' +
          '<button type="button" class="remove" data-act="remove" data-id="' + id + '">Remove</button></span></li>';
      }).join("");
  $("requestTotal").textContent = money(requestTotal());
  $("cartCount").textContent = ids.reduce((n, id) => n + request[id], 0);
}

function addItem(id, qty) {
  const total = (request[id] || 0) + qty;
  if (total > MAX_PER_ITEM) {
    showErrors(merchError, merchSuccess, ["You can request at most " + MAX_PER_ITEM + " of each item. You already have " + (request[id] || 0) + " of " + products[id].name + "."]);
    return false;
  }
  request[id] = total;
  renderRequest();
  return true;
}

$("requestList").addEventListener("click", e => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const id = btn.dataset.id;
  if (btn.dataset.act === "inc") { addItem(id, 1); }
  if (btn.dataset.act === "dec") { request[id]--; if (request[id] < 1) delete request[id]; renderRequest(); }
  if (btn.dataset.act === "remove") { delete request[id]; renderRequest(); }
});

$("qtyMinus").addEventListener("click", () => { mQty.value = Math.max(1, (Number(mQty.value) || 1) - 1); });
$("qtyPlus").addEventListener("click", () => { mQty.value = Math.min(MAX_PER_ITEM, (Number(mQty.value) || 0) + 1); });

function checkPicker() {
  const qty = Number(mQty.value);
  if (mProduct.value === "") { markInvalid(mProduct); return "Please choose a Selected Merchandise item."; }
  if (mQty.value === "" || !Number.isInteger(qty) || qty < 1 || qty > MAX_PER_ITEM) {
    markInvalid(mQty); return "Quantity must be a whole number from 1 to " + MAX_PER_ITEM + " per item.";
  }
  return "";
}

$("addItemBtn").addEventListener("click", () => {
  clearErrors(merchError, merchForm);
  const problem = checkPicker();
  if (problem) { showErrors(merchError, merchSuccess, [problem]); return; }
  addItem(mProduct.value, Number(mQty.value));
});

merchForm.addEventListener("submit", e => {
  e.preventDefault();
  clearErrors(merchError, merchForm);
  const errors = [];
  const name = $("mName").value.trim(), email = $("mEmail").value.trim();

  if (name === "") { errors.push("Full Name is required."); markInvalid($("mName")); }
  if (email === "") { errors.push("Email Address is required."); markInvalid($("mEmail")); }
  else if (!EMAIL_PATTERN.test(email)) { errors.push("Enter a valid email address, like name@example.com."); markInvalid($("mEmail")); }

  if (Object.keys(request).length === 0) {
    const problem = checkPicker();
    if (problem) errors.push(problem);
    else if (!addItem(mProduct.value, Number(mQty.value))) return;
  }

  if (errors.length) { showErrors(merchError, merchSuccess, errors); return; }

  const lines = Object.keys(request).map(id => "<li>" + esc(products[id].name) + " × " + request[id] + " = " + money(products[id].price * request[id]) + "</li>").join("");
  const notes = $("mNotes").value.trim();
  merchSuccess.innerHTML =
    "<h3>✦ MERCH REQUEST RECEIVED</h3>" +
    "<p>Thank you, <strong>" + esc(name) + "</strong>! Your merch request was received.</p>" +
    "<dl><dt>Email:</dt><dd>" + esc(email) + "</dd><dt>Items:</dt><dd><ul>" + lines + "</ul></dd>" +
    "<dt>Estimated total:</dt><dd><strong>" + money(requestTotal()) + "</strong></dd>" +
    (notes ? "<dt>Notes:</dt><dd>" + esc(notes) + "</dd>" : "") + "</dl>" +
    '<button type="button" class="pill" id="newMerch">Start a new request</button>';
  merchSuccess.hidden = false;
  merchSuccess.scrollIntoView({ behavior: "smooth", block: "center" });
  $("newMerch").addEventListener("click", () => {
    merchForm.reset(); Object.keys(request).forEach(k => delete request[k]);
    renderRequest(); merchSuccess.hidden = true; $("mName").focus();
  });
});

const ticketForm = $("ticketForm"), ticketError = $("ticketError"), ticketSuccess = $("ticketSuccess");

ticketForm.addEventListener("submit", e => {
  e.preventDefault();
  clearErrors(ticketError, ticketForm);
  const errors = [];
  const name = $("tName").value.trim(), email = $("tEmail").value.trim();
  const qty = Number($("tQty").value);
  const category = ticketForm.querySelector('input[name="category"]:checked');

  if (name === "") { errors.push("Full Name is required."); markInvalid($("tName")); }
  if (email === "") { errors.push("Email Address is required."); markInvalid($("tEmail")); }
  else if (!EMAIL_PATTERN.test(email)) { errors.push("Enter a valid email address, like name@example.com."); markInvalid($("tEmail")); }
  if (tShow.value === "") { errors.push("Please choose a Selected Concert."); markInvalid(tShow); }

  if ($("tQty").value === "") { errors.push("Number of Tickets is required."); markInvalid($("tQty")); }
  else if (!Number.isInteger(qty) || qty < 1) { errors.push("Number of Tickets must be a whole number of at least 1."); markInvalid($("tQty")); }
  else if (qty > MAX_TICKETS) { errors.push("Ticket requests are limited to " + MAX_TICKETS + " tickets. You entered " + qty + "."); markInvalid($("tQty")); }

  if (!category) errors.push("Please choose a Preferred Ticket Category.");

  if (errors.length) { showErrors(ticketError, ticketSuccess, errors); return; }

  ticketSuccess.innerHTML =
    "<h3>✦ TICKET REQUEST RECEIVED</h3>" +
    "<p>Thank you, <strong>" + esc(name) + "</strong>! Your ticket request was received.</p>" +
    "<dl><dt>Concert:</dt><dd>" + esc(shows[tShow.value]) + "</dd><dt>Tickets:</dt><dd>" + qty + "</dd>" +
    "<dt>Category:</dt><dd>" + esc(category.value) + "</dd><dt>Email:</dt><dd>" + esc(email) + "</dd></dl>";
  ticketSuccess.hidden = false;
  ticketSuccess.scrollIntoView({ behavior: "smooth", block: "center" });
});

renderRequest();

const track = $("track");
$("prevBtn").addEventListener("click", () => track.scrollBy({ left: -track.clientWidth * 0.8, behavior: "smooth" }));
$("nextBtn").addEventListener("click", () => track.scrollBy({ left: track.clientWidth * 0.8, behavior: "smooth" }));

$("noticeClose").addEventListener("click", () => { $("notice").hidden = true; });

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && siteNav.classList.contains("open")) { siteNav.classList.remove("open"); navToggle.setAttribute("aria-expanded", "false"); navToggle.focus(); }
});
