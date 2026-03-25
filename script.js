// Mobile nav toggle
const hamburger = document.getElementById('hamburger');
const navMenu = document.getElementById('nav-menu');

if (hamburger) {
  hamburger.addEventListener('click', () => navMenu.classList.toggle('open'));
}

// ── CART ───────────────────────────────────────────────────
let cart = JSON.parse(localStorage.getItem('stonCart') || '[]');

function saveCart() {
  localStorage.setItem('stonCart', JSON.stringify(cart));
}

function addToCart(name, price, icon) {
  const existing = cart.find(i => i.name === name);
  const totalQty = cart.reduce((s, i) => s + i.qty, 0);

  if (existing) {
    if (existing.qty >= 5) { showToast('⚠️ Max 5 per item!'); return; }
    existing.qty++;
  } else {
    if (totalQty >= 5) { showToast('⚠️ Cart limit is 5 items!'); return; }
    cart.push({ name, price, icon, qty: 1 });
  }
  saveCart();
  renderCart();
  showToast(`${icon} Added to cart!`);
}

function removeFromCart(name) {
  cart = cart.filter(i => i.name !== name);
  saveCart();
  renderCart();
}

function changeQty(name, delta) {
  const item = cart.find(i => i.name === name);
  if (!item) return;
  if (delta > 0 && item.qty >= 5) { showToast('⚠️ Max 5 per item!'); return; }
  item.qty += delta;
  if (item.qty <= 0) removeFromCart(name);
  else { saveCart(); renderCart(); }
}

function clearCart() {
  cart = [];
  saveCart();
  renderCart();
}

function renderCart() {
  const container = document.getElementById('cart-items');
  const footer = document.getElementById('cart-footer');
  const countEl = document.getElementById('cart-count');
  const totalEl = document.getElementById('cart-total');
  if (!container) return;

  const totalQty = cart.reduce((s, i) => s + i.qty, 0);
  const totalPrice = cart.reduce((s, i) => s + i.price * i.qty, 0);

  if (countEl) countEl.textContent = totalQty;
  if (totalEl) totalEl.textContent = `KES ${totalPrice.toLocaleString()}`;

  if (cart.length === 0) {
    container.innerHTML = '<p class="cart-empty">Your cart is empty</p>';
    if (footer) footer.style.display = 'none';
    return;
  }

  if (footer) footer.style.display = 'block';
  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-icon">${item.icon}</div>
      <div class="cart-item-info">
        <h4>${item.name}</h4>
        <span>KES ${(item.price * item.qty).toLocaleString()}</span>
      </div>
      <div class="cart-item-controls">
        <button class="qty-btn" onclick="changeQty('${item.name}', -1)">−</button>
        <span class="qty-num">${item.qty}</span>
        <button class="qty-btn" onclick="changeQty('${item.name}', 1)">+</button>
        <button class="remove-btn" onclick="removeFromCart('${item.name}')">🗑</button>
      </div>
    </div>
  `).join('');
}

function toggleCart() {
  const sidebar = document.getElementById('cart-sidebar');
  const overlay = document.getElementById('cart-overlay');
  if (!sidebar) return;
  sidebar.classList.toggle('open');
  overlay.classList.toggle('open');
}

function checkoutCart() {
  if (cart.length === 0) return;
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const names = cart.map(i => `${i.name} x${i.qty}`).join(', ');
  toggleCart();
  openPayment(names, total);
}

function showToast(msg) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

// Init cart on page load
renderCart();

// ── PAYMENT MODAL ──────────────────────────────────────────
function openPayment(productName, price) {
  document.getElementById('modal-product-name').textContent = productName;
  document.getElementById('modal-price').textContent = `KES ${price.toLocaleString()}`;
  document.getElementById('paymentModal').classList.add('active');
  document.getElementById('pay-success').style.display = 'none';
}

function closePayment() {
  document.getElementById('paymentModal').classList.remove('active');
}

// Close modal on overlay click
const modal = document.getElementById('paymentModal');
if (modal) {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closePayment();
  });
}

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.payment-form').forEach(f => f.classList.remove('active'));

  document.getElementById(`${tab}-form`).classList.add('active');
  event.target.classList.add('active');
}

function submitPayment() {
  const mpesaActive = document.getElementById('mpesa-form').classList.contains('active');

  if (mpesaActive) {
    const name = document.querySelector('#mpesa-form input[type="text"]').value.trim();
    const phone = document.getElementById('mpesa-phone')?.value.trim();
    if (!name || !phone) { showToast('\u26a0\ufe0f Please enter your name and phone number!'); return; }
    if (!/^(07|01|\+254|254)\d{8}$/.test(phone)) { showToast('\u26a0\ufe0f Enter a valid phone e.g. 07XXXXXXXX'); return; }

    // Auto convert to 254XXXXXXXXX format
    const fullPhone = phone.replace(/^\+?254/, '254').replace(/^0/, '254');
    const amount = document.getElementById('modal-price').textContent.replace(/[^0-9]/g, '');
    const description = document.getElementById('modal-product-name').textContent;

    const btn = document.querySelector('#mpesa-form .btn-primary');
    btn.textContent = 'Sending STK Push...';
    btn.disabled = true;

    fetch('http://localhost:3000/mpesa/stkpush', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: fullPhone, amount, description })
    })
    .then(r => r.json())
    .then(data => {
      btn.textContent = 'Pay via M-Pesa';
      btn.disabled = false;
      if (data.success) {
        document.getElementById('pay-success').textContent = '\u2705 STK Push sent! Check your phone to complete payment.';
        document.getElementById('pay-success').style.display = 'block';
        clearCart();
        setTimeout(closePayment, 4000);
      } else {
        showToast('\u26a0\ufe0f Payment failed. Try again.');
      }
    })
    .catch(() => {
      btn.textContent = 'Pay via M-Pesa';
      btn.disabled = false;
      showToast('\u26a0\ufe0f Server error. Is the server running?');
    });

  } else {
    const cardName = document.querySelector('#visa-form input[placeholder="John Doe"]').value.trim();
    const cardNum = document.querySelector('#visa-form input[placeholder="1234 5678 9012 3456"]').value.trim();
    const expiry = document.querySelector('#visa-form input[placeholder="MM/YY"]').value.trim();
    const cvv = document.querySelector('#visa-form input[placeholder="123"]').value.trim();
    if (!cardName || !cardNum || !expiry || !cvv) { showToast('\u26a0\ufe0f Please fill in all card details!'); return; }
    if (cardNum.replace(/\s/g, '').length < 16) { showToast('\u26a0\ufe0f Enter a valid 16-digit card number!'); return; }

    document.getElementById('pay-success').style.display = 'block';
    clearCart();
    setTimeout(closePayment, 2500);
  }
}

// ── BOOKING FORM ───────────────────────────────────────────
function submitBooking() {
  const required = ['fname', 'lname', 'phone', 'service', 'event-date'];
  const missing = required.filter(id => !document.getElementById(id)?.value.trim());

  if (missing.length) {
    alert('Please fill in all required fields.');
    return;
  }

  const success = document.getElementById('booking-success');
  success.style.display = 'block';
  success.scrollIntoView({ behavior: 'smooth' });
}

// ── CONTACT FORM ───────────────────────────────────────────
function submitContact() {
  const name = document.getElementById('c-name')?.value.trim();
  const email = document.getElementById('c-email')?.value.trim();
  const message = document.getElementById('c-message')?.value.trim();

  if (!name || !email || !message) {
    alert('Please fill in your name, email, and message.');
    return;
  }

  const success = document.getElementById('contact-success');
  success.style.display = 'block';
  success.scrollIntoView({ behavior: 'smooth' });
}

// Format card number input with spaces
document.addEventListener('input', (e) => {
  if (e.target.placeholder === '1234 5678 9012 3456') {
    let val = e.target.value.replace(/\D/g, '').substring(0, 16);
    e.target.value = val.replace(/(.{4})/g, '$1 ').trim();
  }
  if (e.target.placeholder === 'MM/YY') {
    let val = e.target.value.replace(/\D/g, '').substring(0, 4);
    if (val.length >= 3) val = val.substring(0, 2) + '/' + val.substring(2);
    e.target.value = val;
  }
});
