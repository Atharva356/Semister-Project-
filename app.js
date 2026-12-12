/**
 * ==============================================================================
 * AgriMandi - Main Application Logic (app.js) - Version 2.0
 * Direct Farmer-to-Buyer Marketplace
 * Pure Vanilla JavaScript (No frameworks, No build step)
 *
 * Architecture:
 * - Supabase Auth for client sessions and JWT tokens
 * - Flask REST API for produce and orders (/api/produce, /api/orders)
 * - Authoritative roles loaded from `profiles` table
 * - Strict XSS protection via escapeHtml()
 * ==============================================================================
 */

// Category fallback preview images
const CATEGORY_IMAGES = {
  Vegetables: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80",
  Fruits: "https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=600&q=80",
  Grains: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80",
  Pulses: "https://images.unsplash.com/photo-1585672840545-21d96677c7f1?auto=format&fit=crop&w=600&q=80",
  Spices: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=600&q=80"
};

// ==============================================================================
// 1. SECURITY & UTILITY HELPERS
// ==============================================================================

/**
 * XSS Sanitizer: Encodes HTML entities in user-controlled strings
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Validates and sanitizes image URLs (http/https only)
 */
function sanitizeImageUrl(url, fallbackCategory = "Vegetables") {
  if (!url || typeof url !== "string") {
    return CATEGORY_IMAGES[fallbackCategory] || CATEGORY_IMAGES.Vegetables;
  }
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:image/")) {
    return escapeHtml(trimmed);
  }
  return CATEGORY_IMAGES[fallbackCategory] || CATEGORY_IMAGES.Vegetables;
}

/**
 * Toast Notification system
 */
function showToast(message, type = "success") {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "toast-error" : ""}`;
  toast.innerHTML = `
    <span>${type === "error" ? "⚠️" : "✅"}</span>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
window.showToast = showToast;

/**
 * Formats amount into Indian Rupee (INR) representation
 */
function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(num);
}

function formatDateTime(dateStr) {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (e) {
    return String(dateStr);
  }
}

// ==============================================================================
// 1.1. MULTILINGUAL I18N SYSTEM (English, Hindi, Marathi) - Feature 3
// ==============================================================================
const I18N_DICTIONARIES = {
  en: {
    "nav.home": "Home",
    "nav.marketplace": "Marketplace",
    "nav.orders": "My Orders",
    "nav.cart": "Cart",
    "nav.login": "Login",
    "nav.portal": "Farmer Portal",
    "nav.signOut": "Sign Out",
    "nav.shop": "Shop",
    "nav.alerts": "Alerts",
    "nav.account": "Account",
    "status.pending": "Pending",
    "status.confirmed": "Confirmed",
    "status.dispatched": "Dispatched",
    "status.delivered": "Delivered",
    "status.cancelled": "Cancelled",
    "status.rejected": "Rejected",
    "marketplace.title": "Direct Farm Marketplace",
    "marketplace.subtitle": "Browse fresh harvests directly from verified growers with zero middleman commissions.",
    "marketplace.searchLabel": "Search Crops / Region",
    "marketplace.searchPlaceholder": "Search crop name, location, or farmer...",
    "marketplace.categoryLabel": "Category",
    "marketplace.allCategories": "All Categories",
    "marketplace.vegetables": "Vegetables",
    "marketplace.fruits": "Fruits",
    "marketplace.grains": "Grains & Cereals",
    "marketplace.pulses": "Pulses & Lentils",
    "marketplace.spices": "Spices & Herbs",
    "marketplace.resetFilters": "Reset Filters",
    "marketplace.available": "Available",
    "marketplace.buyNow": "Buy Now",
    "marketplace.addToCart": "Add to Cart",
    "marketplace.outOfStock": "Out of Stock",
    "cart.title": "Your Harvest Basket",
    "cart.emptyTitle": "Your Cart is Empty",
    "cart.emptyMessage": "Looks like you haven't added any fresh farm produce to your basket yet.",
    "cart.startShopping": "Explore Farm Marketplace",
    "cart.orderSummary": "Order Summary",
    "cart.total": "Total Amount",
    "cart.placeOrder": "Place Order",
    "orders.title": "My Harvest Orders",
    "orders.tabAll": "All Orders",
    "orders.tabActive": "Active",
    "orders.tabDelivered": "Delivered",
    "orders.tabCancelled": "Cancelled",
    "orders.emptyOrders": "No orders found in this filter.",
    "orders.rateOrder": "Rate this order",
    "farmer.title": "Farmer Portal",
    "farmer.myListings": "My Harvest Listings",
    "farmer.incomingOrders": "Incoming Customer Orders",
    "farmer.marketTrends": "Market Trends & Prices",
    "farmer.addNewProduce": "Add New Produce",
    "farmer.cropName": "Crop / Item Name",
    "farmer.category": "Crop Category",
    "farmer.quantity": "Quantity",
    "farmer.unit": "Unit",
    "farmer.price": "Price per Unit (₹)",
    "farmer.location": "Harvest / Farm Location",
    "farmer.publishListing": "Publish Produce Listing",
    "farmer.thisWeek": "This Week",
    "farmer.thisMonth": "This Month",
    "toasts.addedToCart": "Added to harvest basket!",
    "toasts.orderPlaced": "Order placed successfully!",
    "toasts.reviewSubmitted": "Thank you for reviewing!",
    "toasts.signedOut": "Signed out successfully."
  },
  hi: {
    "nav.home": "होम",
    "nav.marketplace": "मंडी बाज़ार",
    "nav.orders": "मेरे ऑर्डर",
    "nav.cart": "टोकरी",
    "nav.login": "लॉग इन",
    "nav.portal": "किसान पोर्टल",
    "nav.signOut": "साइन आउट",
    "nav.shop": "खरीदारी",
    "nav.alerts": "सूचनाएं",
    "nav.account": "खाता",
    "status.pending": "लंबित",
    "status.confirmed": "पुष्टीकृत",
    "status.dispatched": "भेज दिया गया",
    "status.delivered": "वितरित",
    "status.cancelled": "रद्द किया गया",
    "status.rejected": "अस्वीकृत",
    "marketplace.title": "सीधी किसान मंडी",
    "marketplace.subtitle": "सत्यापित किसानों से बिना किसी बिचौलिये के सीधे ताज़ा फसलें खरीदें।",
    "marketplace.searchLabel": "फसल / क्षेत्र खोजें",
    "marketplace.searchPlaceholder": "फसल का नाम, स्थान या किसान खोजें...",
    "marketplace.categoryLabel": "श्रेणी",
    "marketplace.allCategories": "सभी श्रेणियां",
    "marketplace.vegetables": "सब्जियां",
    "marketplace.fruits": "फल",
    "marketplace.grains": "अनाज",
    "marketplace.pulses": "दालें",
    "marketplace.spices": "मसाले",
    "marketplace.resetFilters": "फ़िल्टर रीसेट करें",
    "marketplace.available": "उपलब्ध",
    "marketplace.buyNow": "अभी खरीदें",
    "marketplace.addToCart": "टोकरी में जोड़ें",
    "marketplace.outOfStock": "स्टॉक समाप्त",
    "cart.title": "आपकी फसल टोकरी",
    "cart.emptyTitle": "आपकी टोकरी खाली है",
    "cart.emptyMessage": "लगता है आपने अभी तक अपनी टोकरी में कोई ताज़ा उपज नहीं जोड़ी है।",
    "cart.startShopping": "मंडी बाज़ार देखें",
    "cart.orderSummary": "ऑर्डर सारांश",
    "cart.total": "कुल राशि",
    "cart.placeOrder": "ऑर्डर दें",
    "orders.title": "मेरे फसल ऑर्डर",
    "orders.tabAll": "सभी ऑर्डर",
    "orders.tabActive": "सक्रिय",
    "orders.tabDelivered": "वितरित",
    "orders.tabCancelled": "रद्द",
    "orders.emptyOrders": "इस फ़िल्टर में कोई ऑर्डर नहीं मिला।",
    "orders.rateOrder": "इस ऑर्डर का मूल्यांकन करें",
    "farmer.title": "किसान पोर्टल",
    "farmer.myListings": "मेरी फसल लिस्टिंग",
    "farmer.incomingOrders": "आने वाले ग्राहक ऑर्डर",
    "farmer.marketTrends": "मंडी भाव और रुझान",
    "farmer.addNewProduce": "नई फसल जोड़ें",
    "farmer.cropName": "फसल / वस्तु का नाम",
    "farmer.category": "फसल श्रेणी",
    "farmer.quantity": "मात्रा",
    "farmer.unit": "इकाई",
    "farmer.price": "मूल्य प्रति इकाई (₹)",
    "farmer.location": "खेत / मंडी स्थान",
    "farmer.publishListing": "फसल लिस्टिंग प्रकाशित करें",
    "farmer.thisWeek": "इस सप्ताह",
    "farmer.thisMonth": "इस महीने",
    "toasts.addedToCart": "टोकरी में जोड़ा गया!",
    "toasts.orderPlaced": "ऑर्डर सफलतापूर्वक दिया गया!",
    "toasts.reviewSubmitted": "समीक्षा के लिए धन्यवाद!",
    "toasts.signedOut": "सफलतापूर्वक साइन आउट किया गया।"
  },
  mr: {
    "nav.home": "मुख्यपृष्ठ",
    "nav.marketplace": "शेतकरी बाजार",
    "nav.orders": "माझ्या ऑर्डर्स",
    "nav.cart": "खरेदी टोपली",
    "nav.login": "लॉग इन",
    "nav.portal": "शेतकरी पोर्टल",
    "nav.signOut": "साइन आउट",
    "nav.shop": "खरेदी",
    "nav.alerts": "सूचना",
    "nav.account": "खाते",
    "status.pending": "प्रलंबित",
    "status.confirmed": "निश्चित झाले",
    "status.dispatched": "पाठवले",
    "status.delivered": "पोहोचवले",
    "status.cancelled": "रद्द झाले",
    "status.rejected": "नाकारले",
    "marketplace.title": "थेट शेतकरी बाजारपेठ",
    "marketplace.subtitle": "मध्यस्थांशिवाय थेट शेतकऱ्यांकडून ताजी कृषी उत्पादने खरेदी करा.",
    "marketplace.searchLabel": "पीक / परिसर शोधा",
    "marketplace.searchPlaceholder": "पिकाचे नाव, ठिकाण किंवा शेतकरी शोधा...",
    "marketplace.categoryLabel": "प्रवर्ग",
    "marketplace.allCategories": "सर्व प्रवर्ग",
    "marketplace.vegetables": "भाजीपाला",
    "marketplace.fruits": "फळे",
    "marketplace.grains": "धान्य आणि कडधान्ये",
    "marketplace.pulses": "डाळी",
    "marketplace.spices": "मसाले",
    "marketplace.resetFilters": "फिल्टर रीसेट करा",
    "marketplace.available": "उपलब्ध",
    "marketplace.buyNow": "आत्ताच खरेदी करा",
    "marketplace.addToCart": "टोपलीत जोडा",
    "marketplace.outOfStock": "साठा संपला",
    "cart.title": "तुमची खरेदी टोपली",
    "cart.emptyTitle": "तुमची टोपली रिकामी आहे",
    "cart.emptyMessage": "तुम्ही अजून टोपलीत कोणतेही ताजे शेतमाल जोडलेले नाही.",
    "cart.startShopping": "बाजारपेठ पहा",
    "cart.orderSummary": "ऑर्डर सारांश",
    "cart.total": "एकूण रक्कम",
    "cart.placeOrder": "ऑर्डर नोंदवा",
    "orders.title": "माझ्या शेतमाल ऑर्डर्स",
    "orders.tabAll": "सर्व ऑर्डर्स",
    "orders.tabActive": "सक्रिय",
    "orders.tabDelivered": "पोहोचवले",
    "orders.tabCancelled": "रद्द",
    "orders.emptyOrders": "या फिल्टरमध्ये कोणतीही ऑर्डर सापडली नाही.",
    "orders.rateOrder": "या ऑर्डरला रेटिंग द्या",
    "farmer.title": "शेतकरी पोर्टल",
    "farmer.myListings": "माझी शेतमाल यादी",
    "farmer.incomingOrders": "ग्राहक ऑर्डर्स",
    "farmer.marketTrends": "बाजार भाव आणि कल",
    "farmer.addNewProduce": "नवीन शेतमाल जोडा",
    "farmer.cropName": "पिकाचे / मालाचे नाव",
    "farmer.category": "माल प्रवर्ग",
    "farmer.quantity": "प्रमाण",
    "farmer.unit": "एकक",
    "farmer.price": "दर प्रति एकक (₹)",
    "farmer.location": "शेत / बाजारपेठ ठिकाण",
    "farmer.publishListing": "शेतमाल यादी प्रसिद्ध करा",
    "farmer.thisWeek": "या आठवड्यात",
    "farmer.thisMonth": "या महिन्यात",
    "toasts.addedToCart": "टोपलीत जोडले गेले!",
    "toasts.orderPlaced": "ऑर्डर यशस्वीरित्या नोंदवली गेली!",
    "toasts.reviewSubmitted": "अभिप्राय दिल्याबद्दल धन्यवाद!",
    "toasts.signedOut": "यशस्वीरित्या साइन आउट केले."
  }
};

function getCurrentLanguage() {
  return localStorage.getItem("agrimandi_lang") || "en";
}

function t(key, lang = null) {
  const currentLang = lang || getCurrentLanguage();
  const dict = I18N_DICTIONARIES[currentLang] || I18N_DICTIONARIES.en;
  if (dict && dict[key]) {
    return dict[key];
  }
  // Fallback to English
  if (I18N_DICTIONARIES.en && I18N_DICTIONARIES.en[key]) {
    return I18N_DICTIONARIES.en[key];
  }
  return key;
}
window.t = t;

function applyTranslations(lang = null) {
  const currentLang = lang || getCurrentLanguage();
  document.documentElement.lang = currentLang;

  // Update all elements with data-i18n
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    const val = t(key, currentLang);
    if (val && val !== key) {
      el.textContent = val;
    }
  });

  // Update inputs with data-i18n-placeholder
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.getAttribute("data-i18n-placeholder");
    const val = t(key, currentLang);
    if (val && val !== key) {
      el.placeholder = val;
    }
  });

  // Sync language selector dropdowns
  document.querySelectorAll(".lang-select").forEach(sel => {
    sel.value = currentLang;
  });
}
window.applyTranslations = applyTranslations;

function initI18n() {
  const currentLang = getCurrentLanguage();
  applyTranslations(currentLang);

  document.querySelectorAll(".lang-select").forEach(sel => {
    sel.value = currentLang;
    sel.onchange = (e) => {
      const selected = e.target.value;
      localStorage.setItem("agrimandi_lang", selected);
      applyTranslations(selected);
    };
  });
}

function getStatusBadge(status) {
  const s = String(status || "Pending");
  let badgeClass = "badge-pending";
  if (s === "Confirmed") badgeClass = "badge-confirmed";
  else if (s === "Dispatched") badgeClass = "badge-dispatched";
  else if (s === "Delivered") badgeClass = "badge-delivered";
  else if (s === "Cancelled") badgeClass = "badge-cancelled";
  else if (s === "Rejected") badgeClass = "badge-rejected";

  const key = `status.${s.toLowerCase()}`;
  const translated = t(key);
  return `<span class="badge ${badgeClass}" data-i18n="${key}">${escapeHtml(translated)}</span>`;
}

function getPaymentBadge(order) {
  const pm = String((order && (order.paymentMethod || order.payment_method)) || "cod").toLowerCase();
  const ps = String((order && (order.paymentStatus || order.payment_status)) || (pm === "online" ? "pending" : "cod_pending")).toLowerCase();

  if (ps === "paid") {
    return `<span class="payment-badge payment-badge-paid">✓ Paid${pm === "online" ? " (Online)" : " (COD)"}</span>`;
  }
  if (ps === "refunded") {
    return `<span class="payment-badge payment-badge-refunded">↺ Refunded</span>`;
  }
  if (ps === "failed") {
    return `<span class="payment-badge payment-badge-failed">✕ Payment Failed</span>`;
  }
  if (pm === "cod" || ps === "cod_pending") {
    return `<span class="payment-badge payment-badge-cod">💵 Cash on Delivery</span>`;
  }
  return `<span class="payment-badge payment-badge-pending">⏳ Payment Pending</span>`;
}

function getPaymentMethodLabel(order) {
  const pm = String((order && (order.paymentMethod || order.payment_method)) || "cod").toLowerCase();
  return pm === "online" ? "Online Payment (Razorpay)" : "Cash on Delivery (COD)";
}

/**
 * Orchestrates Razorpay payment for one or more pending online orders.
 * Uses live Razorpay Checkout SDK when keys are configured, or opens
 * the built-in Razorpay Test Simulator modal in offline/mock mode.
 */
async function initiateRazorpayPaymentFlow(orderIds, { onSuccess, onFailure } = {}) {
  const ids = Array.isArray(orderIds) ? orderIds.filter(Boolean) : [orderIds].filter(Boolean);
  if (ids.length === 0) {
    if (typeof onFailure === "function") onFailure("No orders provided for payment.");
    return;
  }

  const createResp = await window.agriMandiApi.payments.createOrder(ids);
  if (!createResp.success || !createResp.data) {
    const err = createResp.error || "Unable to initialize payment session.";
    showToast(err, "error");
    if (typeof onFailure === "function") onFailure(err);
    return;
  }

  const session = createResp.data;

  // Live Razorpay Checkout Mode
  if (session.mode === "live") {
    if (typeof window.Razorpay !== "function") {
      const msg = "Razorpay Checkout SDK could not load. Please refresh or check your browser settings.";
      showToast(msg, "error");
      await window.agriMandiApi.payments.fail(session.razorpayOrderId, msg);
      if (typeof onFailure === "function") onFailure(msg);
      return;
    }

    let handled = false;
    const rzp = new window.Razorpay({
      key: session.keyId,
      amount: session.amount,
      currency: session.currency || "INR",
      name: "AgriMandi",
      description: `Direct Farm Order (${session.orderIds.join(", ")})`,
      order_id: session.razorpayOrderId,
      prefill: session.prefill || {},
      theme: { color: "#2e7d32" },
      handler: async function (response) {
        handled = true;
        const verifyResp = await window.agriMandiApi.payments.verify({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature
        });
        if (verifyResp.success) {
          showToast("Payment verified! Order confirmed with farmer.");
          if (typeof onSuccess === "function") onSuccess(verifyResp.data);
        } else {
          const msg = verifyResp.error || "Payment verification failed.";
          showToast(msg, "error");
          if (typeof onFailure === "function") onFailure(msg);
        }
      },
      modal: {
        ondismiss: async function () {
          if (handled) return;
          await window.agriMandiApi.payments.fail(session.razorpayOrderId, "Payment modal closed by buyer");
          if (typeof onFailure === "function") onFailure("Payment was cancelled. You can retry from My Orders.");
        }
      }
    });

    rzp.on("payment.failed", async function (resp) {
      handled = true;
      const reason = (resp && resp.error && resp.error.description) || "Payment failed";
      await window.agriMandiApi.payments.fail(session.razorpayOrderId, reason);
      showToast(reason, "error");
      if (typeof onFailure === "function") onFailure(reason);
    });

    rzp.open();
    return;
  }

  // Mock / Test Simulator Modal (when Razorpay live keys are not configured)
  openMockRazorpayModal(session, { onSuccess, onFailure });
}

function openMockRazorpayModal(session, { onSuccess, onFailure } = {}) {
  let modal = document.getElementById("mockRazorpayModal");
  if (modal) modal.remove();

  modal = document.createElement("div");
  modal.className = "modal-overlay active";
  modal.id = "mockRazorpayModal";
  modal.innerHTML = `
    <div class="modal-content" style="max-width: 440px;">
      <div class="modal-header" style="background: linear-gradient(135deg, #1b5e20, #2e7d32); color: #fff; border-radius: var(--radius-lg) var(--radius-lg) 0 0;">
        <div>
          <h3 style="margin: 0; color: #fff; font-size: 1.05rem;">💳 AgriMandi Razorpay Checkout</h3>
          <small style="opacity: 0.9;">Test Mode Simulator • Order(s): ${escapeHtml(session.orderIds.join(", "))}</small>
        </div>
        <button type="button" class="modal-close-btn" id="closeMockRzpModal" aria-label="Close" style="color: #fff;">&times;</button>
      </div>
      <div class="modal-body">
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; background: var(--surface-alt); border-radius: var(--radius-md); margin-bottom: 14px;">
          <span style="color: var(--text-muted); font-size: 0.9rem;">Payable Amount</span>
          <strong style="font-size: 1.3rem; color: var(--primary);">${formatCurrency(session.amountInr)}</strong>
        </div>

        <div class="rzp-sim-tabs" id="rzpSimTabs">
          <button type="button" class="rzp-sim-tab active" data-sim-tab="upi">📱 UPI</button>
          <button type="button" class="rzp-sim-tab" data-sim-tab="card">💳 Card</button>
          <button type="button" class="rzp-sim-tab" data-sim-tab="netbanking">🏦 Netbanking</button>
        </div>

        <div id="rzpSimPanel" style="padding: 12px; border: 1px solid var(--border-color); border-radius: var(--radius-md); margin-bottom: 14px; font-size: 0.88rem; color: var(--text-muted);">
          Instant UPI via GPay / PhonePe / Paytm (Test VPA: <code>success@razorpay</code>)
        </div>

        <p style="font-size: 0.78rem; color: var(--text-muted); margin: 0;">
          Razorpay live keys are not set in <code>backend/.env</code>, so this simulator signs and verifies your test payment using HMAC-SHA256 on the server.
        </p>
      </div>
      <div class="modal-footer" style="justify-content: space-between;">
        <button type="button" class="btn btn-outline btn-sm" id="mockRzpFailBtn" style="color: var(--danger); border-color: #fecaca;">
          ✕ Simulate Failure
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="mockRzpPayBtn">
          ✓ Pay ${formatCurrency(session.amountInr)} Now
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const tabDescriptions = {
    upi: "Instant UPI via GPay / PhonePe / Paytm (Test VPA: <code>success@razorpay</code>)",
    card: "Visa / Mastercard / RuPay Debit & Credit Cards (Test Card: <code>4111 •••• •••• 1111</code>)",
    netbanking: "HDFC, SBI, ICICI, Axis & 40+ Indian Banks (Test Netbanking)"
  };
  modal.querySelectorAll(".rzp-sim-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      modal.querySelectorAll(".rzp-sim-tab").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.getAttribute("data-sim-tab");
      const panel = document.getElementById("rzpSimPanel");
      if (panel) panel.innerHTML = tabDescriptions[tab] || tabDescriptions.upi;
    });
  });

  const closeModal = () => modal.remove();

  const handleFail = async (reason) => {
    closeModal();
    await window.agriMandiApi.payments.fail(session.razorpayOrderId, reason);
    showToast(reason, "error");
    if (typeof onFailure === "function") onFailure(reason);
  };

  document.getElementById("closeMockRzpModal").addEventListener("click", () => handleFail("Payment cancelled by buyer"));
  document.getElementById("mockRzpFailBtn").addEventListener("click", () => handleFail("Simulated payment failure"));

  document.getElementById("mockRzpPayBtn").addEventListener("click", async () => {
    const payBtn = document.getElementById("mockRzpPayBtn");
    const failBtn = document.getElementById("mockRzpFailBtn");
    if (payBtn) { payBtn.disabled = true; payBtn.textContent = "Verifying Payment..."; }
    if (failBtn) failBtn.disabled = true;

    const mockResp = await window.agriMandiApi.payments.mockPay(session.razorpayOrderId);
    if (!mockResp.success || !mockResp.data) {
      closeModal();
      const err = mockResp.error || "Mock payment authorization failed";
      showToast(err, "error");
      if (typeof onFailure === "function") onFailure(err);
      return;
    }

    const verifyResp = await window.agriMandiApi.payments.verify(mockResp.data);
    closeModal();
    if (verifyResp.success) {
      showToast("Payment verified! Order confirmed with farmer.");
      if (typeof onSuccess === "function") onSuccess(verifyResp.data);
    } else {
      const err = verifyResp.error || "Payment verification failed";
      showToast(err, "error");
      if (typeof onFailure === "function") onFailure(err);
    }
  });
}

/**
 * Renders rating star badges for cards, product details, and farmer listings
 */
function renderRatingBadge(rating, reviewCount, showMutedIfZero = true) {
  const count = Number(reviewCount) || 0;
  const num = Number(rating) || 0;
  if (count <= 0) {
    if (!showMutedIfZero) return "";
    return `<span class="rating-badge rating-muted">★ No reviews yet</span>`;
  }
  return `<span class="rating-badge">★ ${num.toFixed(1)} <span class="rating-count">(${count})</span></span>`;
}

/**
 * Universal Action Confirmation Modal ("Are you sure?")
 */
function showConfirmDialog({
  title = "⚠️ Confirm Action",
  message = "Are you sure you want to proceed?",
  requireReason = false,
  reasonPlaceholder = "Please provide a reason...",
  confirmText = "Confirm",
  isDanger = false,
  onConfirm
}) {
  let modal = document.getElementById("confirmActionModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.className = "modal-overlay";
    modal.id = "confirmActionModal";
    modal.innerHTML = `
      <div class="modal-content" style="max-width: 440px;">
        <div class="modal-header">
          <h3 id="confirmModalTitle">⚠️ Confirmation</h3>
          <button type="button" class="modal-close-btn" id="closeConfirmModal" aria-label="Close dialog">&times;</button>
        </div>
        <div class="modal-body">
          <p id="confirmModalMessage" style="font-size: 1rem; color: var(--text-main); margin-bottom: 14px;"></p>
          <div id="confirmModalInputGroup" style="display: none; margin-top: 10px;">
            <label for="confirmModalReason" class="form-label" style="font-size: 0.85rem;">Reason *</label>
            <textarea id="confirmModalReason" class="form-control" rows="2"></textarea>
            <small id="confirmModalReasonError" class="error-message" style="display: none;">Reason is required.</small>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline btn-sm" id="cancelConfirmModalBtn">Cancel</button>
          <button type="button" class="btn btn-sm" id="executeConfirmModalBtn">Confirm</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  const titleEl = modal.querySelector("#confirmModalTitle");
  const msgEl = modal.querySelector("#confirmModalMessage");
  const inputGroup = modal.querySelector("#confirmModalInputGroup");
  const reasonInput = modal.querySelector("#confirmModalReason");
  const reasonError = modal.querySelector("#confirmModalReasonError");
  const cancelBtn = modal.querySelector("#cancelConfirmModalBtn");
  const closeBtn = modal.querySelector("#closeConfirmModal");
  const confirmBtn = modal.querySelector("#executeConfirmModalBtn");

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;

  if (requireReason) {
    if (inputGroup) inputGroup.style.display = "block";
    if (reasonInput) {
      reasonInput.value = "";
      reasonInput.placeholder = reasonPlaceholder;
      reasonInput.classList.remove("is-invalid");
    }
    if (reasonError) reasonError.style.display = "none";
  } else {
    if (inputGroup) inputGroup.style.display = "none";
  }

  if (confirmBtn) {
    confirmBtn.textContent = confirmText;
    confirmBtn.className = isDanger ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm";
  }

  const closeModal = () => {
    modal.classList.remove("active");
  };

  const handleConfirm = async () => {
    let reasonVal = "";
    if (requireReason && reasonInput) {
      reasonVal = reasonInput.value.trim();
      if (!reasonVal) {
        reasonInput.classList.add("is-invalid");
        if (reasonError) reasonError.style.display = "block";
        return;
      }
    }
    closeModal();
    if (typeof onConfirm === "function") {
      await onConfirm(reasonVal);
    }
  };

  // Re-bind click handlers cleanly
  if (cancelBtn) cancelBtn.onclick = closeModal;
  if (closeBtn) closeBtn.onclick = closeModal;
  if (confirmBtn) confirmBtn.onclick = handleConfirm;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };

  modal.classList.add("active");
  if (requireReason && reasonInput) {
    setTimeout(() => reasonInput.focus(), 100);
  }
}
window.showConfirmDialog = showConfirmDialog;

// ==============================================================================
// 1.5. CLIENT-SIDE SHOPPING CART
// ==============================================================================
const CART_STORAGE_KEY = "agrimandi_cart";

function getCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveCart(cartItems) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  updateCartBadges();
}

function addToCart(item, qty = 1) {
  const cart = getCart();
  const existing = cart.find(i => String(i.id) === String(item.id));
  const maxStock = Number(item.quantity) || 9999;

  if (existing) {
    const newQty = existing.quantity + qty;
    if (newQty > maxStock) {
      existing.quantity = maxStock;
      showToast(`Only ${maxStock} ${item.unit} available in stock for ${item.name}.`, "error");
    } else {
      existing.quantity = newQty;
      showToast(`Added another ${item.name} to your cart!`);
    }
  } else {
    cart.push({
      id: item.id,
      name: item.name,
      category: item.category,
      price: Number(item.price),
      unit: item.unit || "Kg",
      quantity: Math.min(qty, maxStock),
      maxQuantity: maxStock,
      farmerName: item.farmerName || "Verified Grower",
      location: item.location || "India",
      image: item.image
    });
    showToast(`"${item.name}" added to cart!`);
  }
  saveCart(cart);
  animateCartBadge();
}

function updateCartQuantity(id, newQty) {
  let cart = getCart();
  const item = cart.find(i => String(i.id) === String(id));
  if (!item) return;

  const validQty = Math.max(1, Math.min(newQty, item.maxQuantity || 9999));
  item.quantity = validQty;
  saveCart(cart);
  renderCartPage();
}

function removeFromCart(id) {
  let cart = getCart();
  const item = cart.find(i => String(i.id) === String(id));
  const name = item ? item.name : "Item";
  cart = cart.filter(i => String(i.id) !== String(id));
  saveCart(cart);
  showToast(`"${name}" removed from cart.`);
  renderCartPage();
}

function clearCart() {
  localStorage.removeItem(CART_STORAGE_KEY);
  updateCartBadges();
}

function updateCartBadges() {
  const cart = getCart();
  const totalCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  const badges = document.querySelectorAll("#navCartBadge, #mobileNavCartBadge");
  badges.forEach(b => {
    b.textContent = totalCount;
    b.style.display = totalCount > 0 ? "inline-flex" : "none";
  });
}

function animateCartBadge() {
  const badges = document.querySelectorAll("#navCartBadge, #mobileNavCartBadge");
  badges.forEach(b => {
    b.classList.remove("bounce");
    void b.offsetWidth; // Trigger reflow
    b.classList.add("bounce");
    setTimeout(() => b.classList.remove("bounce"), 300);
  });
}

// ==============================================================================
// FAVORITES & BOOKMARKS STATE & HELPERS (Feature 4)
// ==============================================================================
const FAV_STORAGE_KEY = "agrimandi_favorites";
let buyerFavorites = {
  produceIds: new Set(),
  farmerIds: new Set(),
  produce: [],
  farmers: []
};

function getLocalFavorites() {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { produceIds: [], farmerIds: [] };
  } catch {
    return { produceIds: [], farmerIds: [] };
  }
}

function saveLocalFavorites(produceIds, farmerIds) {
  try {
    localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify({
      produceIds: Array.from(produceIds),
      farmerIds: Array.from(farmerIds)
    }));
  } catch (err) {
    console.warn("Could not save favorites to localStorage", err);
  }
}

function updateFavBadges() {
  const count = (buyerFavorites.produceIds ? buyerFavorites.produceIds.size : 0) + 
                (buyerFavorites.farmerIds ? buyerFavorites.farmerIds.size : 0);
  const badges = document.querySelectorAll("#navFavBadge, .fav-badge");
  badges.forEach(b => {
    b.textContent = count;
    b.style.display = count > 0 ? "inline-flex" : "none";
  });
}

function animateFavBadge() {
  const badges = document.querySelectorAll("#navFavBadge, .fav-badge");
  badges.forEach(b => {
    b.classList.remove("bounce");
    void b.offsetWidth;
    b.classList.add("bounce");
    setTimeout(() => b.classList.remove("bounce"), 300);
  });
}

async function loadBuyerFavorites() {
  const local = getLocalFavorites();
  buyerFavorites.produceIds = new Set(local.produceIds || []);
  buyerFavorites.farmerIds = new Set(local.farmerIds || []);
  updateFavBadges();

  const user = await window.agriMandiSupabase?.getCurrentUser?.();
  if (user && user.role === "buyer" && window.agriMandiApi?.favorites) {
    try {
      const resp = await window.agriMandiApi.favorites.list();
      if (resp.success && resp.data) {
        buyerFavorites.produce = resp.data.produce || [];
        buyerFavorites.farmers = resp.data.farmers || [];
        buyerFavorites.produceIds = new Set(resp.data.produceIds || []);
        buyerFavorites.farmerIds = new Set(resp.data.farmerIds || []);
        saveLocalFavorites(buyerFavorites.produceIds, buyerFavorites.farmerIds);
        updateFavBadges();
      }
    } catch (e) {
      console.warn("Could not sync favorites with server:", e);
    }
  }
}

async function toggleProduceFavorite(produceId, buttonEl) {
  const isCurrentlyFav = buyerFavorites.produceIds.has(String(produceId));
  const newFav = !isCurrentlyFav;

  if (newFav) {
    buyerFavorites.produceIds.add(String(produceId));
  } else {
    buyerFavorites.produceIds.delete(String(produceId));
  }
  saveLocalFavorites(buyerFavorites.produceIds, buyerFavorites.farmerIds);
  updateFavBadges();
  animateFavBadge();

  if (buttonEl) {
    if (newFav) {
      buttonEl.classList.add("active");
      buttonEl.innerHTML = "❤️";
      buttonEl.title = "Remove from Saved";
    } else {
      buttonEl.classList.remove("active");
      buttonEl.innerHTML = "🤍";
      buttonEl.title = "Save to Favorites";
    }
  }

  const detailBtn = document.querySelector(`[data-detail-fav-id="${produceId}"]`);
  if (detailBtn) {
    if (newFav) {
      detailBtn.classList.add("active");
      detailBtn.innerHTML = "❤️ Saved";
    } else {
      detailBtn.classList.remove("active");
      detailBtn.innerHTML = "🤍 Save";
    }
  }

  showToast(
    newFav ? (t("toasts.saved") || "Saved to your favourites! ❤️") : (t("toasts.removedSaved") || "Removed from your favourites."),
    newFav ? "success" : "info"
  );

  const user = await window.agriMandiSupabase?.getCurrentUser?.();
  if (user && user.role === "buyer" && window.agriMandiApi?.favorites) {
    try {
      if (newFav) {
        await window.agriMandiApi.favorites.add({ produceId });
      } else {
        await window.agriMandiApi.favorites.remove({ produceId });
      }
    } catch (err) {
      console.warn("Error syncing favorite to server:", err);
    }
  }
}

async function toggleFarmerFavorite(farmerId, buttonEl) {
  if (!farmerId) return;
  const isCurrentlyFav = buyerFavorites.farmerIds.has(String(farmerId));
  const newFav = !isCurrentlyFav;

  if (newFav) {
    buyerFavorites.farmerIds.add(String(farmerId));
  } else {
    buyerFavorites.farmerIds.delete(String(farmerId));
  }
  saveLocalFavorites(buyerFavorites.produceIds, buyerFavorites.farmerIds);
  updateFavBadges();
  animateFavBadge();

  if (buttonEl) {
    if (newFav) {
      buttonEl.classList.add("active");
      buttonEl.innerHTML = "❤️ Saved Farmer";
    } else {
      buttonEl.classList.remove("active");
      buttonEl.innerHTML = "🤍 Save Farmer";
    }
  }

  showToast(
    newFav ? "Saved farmer to favourites! ❤️" : "Removed farmer from favourites.",
    newFav ? "success" : "info"
  );

  const user = await window.agriMandiSupabase?.getCurrentUser?.();
  if (user && user.role === "buyer" && window.agriMandiApi?.favorites) {
    try {
      if (newFav) {
        await window.agriMandiApi.favorites.add({ farmerId });
      } else {
        await window.agriMandiApi.favorites.remove({ farmerId });
      }
    } catch (err) {
      console.warn("Error syncing farmer favorite:", err);
    }
  }
}

function showInputError(fieldId, message) {
  const input = document.getElementById(fieldId);
  if (!input) return;
  input.classList.add("is-invalid");
  let errorEl = input.nextElementSibling;
  if (!errorEl || !errorEl.classList.contains("error-message")) {
    errorEl = document.createElement("div");
    errorEl.className = "error-message";
    input.parentNode.appendChild(errorEl);
  }
  errorEl.textContent = message;
  errorEl.style.display = "block";
}

function clearInputError(fieldId) {
  const input = document.getElementById(fieldId);
  if (!input) return;
  input.classList.remove("is-invalid");
  const errorEl = input.nextElementSibling;
  if (errorEl && errorEl.classList.contains("error-message")) {
    errorEl.style.display = "none";
  }
}

// ==============================================================================
// 2. AUTHENTICATION & ROLE GUARDS
// ==============================================================================

/**
 * Strict Role Guard on Page Load
 * Reads authoritative role from Supabase profiles table.
 * Redirects unauthorized users immediately.
 */
async function enforceRoleGuards() {
  const path = window.location.pathname;
  const isFarmerPage = path.includes("farmer-dashboard.html");
  const isBuyerProtectedPage = path.includes("buyer-dashboard.html") || 
                               path.includes("cart.html") || 
                               path.includes("orders.html") || 
                               path.includes("order-detail.html") ||
                               path.includes("order-success.html");
  const isAuthPage = path.includes("login.html") || path.includes("register.html");

  if (!window.agriMandiSupabase) return;

  const currentUser = await window.agriMandiSupabase.getCurrentUser();

  // Protected farmer portal
  if (isFarmerPage) {
    if (!currentUser) {
      window.location.replace("login.html?role=farmer");
      return;
    }
    if (currentUser.role !== "farmer") {
      showToast("Access restricted: Farmer portal requires a registered farmer profile.", "error");
      setTimeout(() => window.location.replace("buyer-dashboard.html"), 1200);
      return;
    }
  }

  // Protected buyer marketplace & shopping pages
  if (isBuyerProtectedPage) {
    if (!currentUser) {
      window.location.replace("login.html?role=buyer");
      return;
    }
  }

  // If already logged in, redirect away from login/register
  if (isAuthPage && currentUser) {
    if (currentUser.role === "farmer") {
      window.location.replace("farmer-dashboard.html");
    } else {
      window.location.replace("buyer-dashboard.html");
    }
  }
}

/**
 * Login and Registration form bindings
 */
function initAuthForms() {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value.trim();
      const submitBtn = document.getElementById("loginSubmitBtn");

      let isValid = true;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        showInputError("email", "Please enter a valid email address");
        isValid = false;
      } else {
        clearInputError("email");
      }

      if (!password || password.length < 6) {
        showInputError("password", "Password must be at least 6 characters");
        isValid = false;
      } else {
        clearInputError("password");
      }

      if (!isValid) return;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Verifying with Supabase...";
      }

      const result = await window.agriMandiSupabase.signIn(email, password);

      if (result.error) {
        showToast(result.error.message || "Invalid email or password", "error");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign In to AgriMandi";
        }
        return;
      }

      // Query authoritative role from profiles table
      const user = await window.agriMandiSupabase.getCurrentUser();
      if (!user) {
        showToast("Authenticated, but could not load profile.", "error");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign In to AgriMandi";
        }
        return;
      }

      showToast(`Welcome back, ${user.name}! Redirecting...`);

      setTimeout(() => {
        if (user.role === "farmer") {
          window.location.href = "farmer-dashboard.html";
        } else {
          window.location.href = "buyer-dashboard.html";
        }
      }, 700);
    });
  }

  const registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("name").value.trim();
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value.trim();
      const role = document.getElementById("role").value;
      const location = document.getElementById("location") ? document.getElementById("location").value.trim() : "";
      const submitBtn = document.getElementById("registerSubmitBtn");

      let isValid = true;
      if (!name) {
        showInputError("name", "Full name is required");
        isValid = false;
      } else {
        clearInputError("name");
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        showInputError("email", "Please enter a valid email address");
        isValid = false;
      } else {
        clearInputError("email");
      }

      if (!password || password.length < 6) {
        showInputError("password", "Password must be at least 6 characters");
        isValid = false;
      } else {
        clearInputError("password");
      }

      if (!isValid) return;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Creating account in Supabase...";
      }

      const result = await window.agriMandiSupabase.signUp(email, password, { name, role, location });

      if (result.error) {
        showToast(result.error.message || "Registration failed", "error");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Create My Account";
        }
        return;
      }

      // If email confirmation is enabled in Supabase, session will be null
      if (result.user && !result.session) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Create My Account";
        }
        showToast("Account created! Please check your email to confirm your account.", "info");
        const form = document.getElementById("registerForm");
        if (form) {
          form.innerHTML = `
            <div style="padding: 1.5rem; text-align: center; border-radius: 8px; background-color: #d1e7dd; color: #0f5132; border: 1px solid #badbcc; margin-bottom: 1.5rem;">
              <h3 style="margin-top: 0; font-size: 1.25rem;">📧 Confirmation Email Sent!</h3>
              <p style="margin-bottom: 0.75rem;">We've sent an activation link to <strong>${escapeHtml(email)}</strong>.</p>
              <p style="font-size: 0.9rem; color: #146c43; margin-bottom: 1.25rem;">Please check your inbox (and spam folder) and click the link to activate your AgriMandi account.</p>
              <a href="login.html" class="btn btn-primary" style="display: inline-block;">Go to Sign In</a>
            </div>
          `;
        }
        return;
      }

      showToast("Account created successfully! Redirecting...");

      setTimeout(() => {
        if (role === "farmer") {
          window.location.href = "farmer-dashboard.html";
        } else {
          window.location.href = "buyer-dashboard.html";
        }
      }, 800);
    });
  }
}

// ==============================================================================
// 3. FARMER DASHBOARD LOGIC (Live API & Orders Fulfillment)
// ==============================================================================

let currentFarmerProduce = [];
let currentFarmerOrders = [];

async function initFarmerDashboard() {
  const tableBody = document.getElementById("farmerProduceTableBody");
  const addForm = document.getElementById("addProduceForm");
  if (!tableBody && !addForm) return;

  const currentUser = await window.agriMandiSupabase.getCurrentUser();
  if (!currentUser) return;

  // Setup tabs
  const tabListingsBtn = document.getElementById("tabListingsBtn");
  const tabOrdersBtn = document.getElementById("tabOrdersBtn");
  const tabMarketPricesBtn = document.getElementById("tabMarketPricesBtn");
  const tabEarningsBtn = document.getElementById("tabEarningsBtn");
  const viewListingsTab = document.getElementById("viewListingsTab");
  const viewOrdersTab = document.getElementById("viewOrdersTab");
  const viewMarketPricesTab = document.getElementById("viewMarketPricesTab");
  const viewEarningsTab = document.getElementById("viewEarningsTab");
  const statDeliveredRevenue = document.getElementById("statTotalRevenue");

  const switchFarmerTab = (tabName) => {
    if (tabListingsBtn) tabListingsBtn.className = tabName === "listings" ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    if (tabOrdersBtn) tabOrdersBtn.className = tabName === "orders" ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    if (tabMarketPricesBtn) tabMarketPricesBtn.className = tabName === "market" ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";
    if (tabEarningsBtn) tabEarningsBtn.className = tabName === "earnings" ? "btn btn-primary btn-sm" : "btn btn-outline btn-sm";

    if (viewListingsTab) viewListingsTab.style.display = tabName === "listings" ? "block" : "none";
    if (viewOrdersTab) viewOrdersTab.style.display = tabName === "orders" ? "block" : "none";
    if (viewMarketPricesTab) viewMarketPricesTab.style.display = tabName === "market" ? "block" : "none";
    if (viewEarningsTab) viewEarningsTab.style.display = tabName === "earnings" ? "block" : "none";

    if (tabName === "market") {
      initMarketTrendsView();
    } else if (tabName === "earnings") {
      initFarmerEarningsView();
    }
  };

  if (tabListingsBtn) tabListingsBtn.onclick = () => switchFarmerTab("listings");
  if (tabOrdersBtn) tabOrdersBtn.onclick = () => switchFarmerTab("orders");
  if (tabMarketPricesBtn) tabMarketPricesBtn.onclick = () => switchFarmerTab("market");
  if (tabEarningsBtn) tabEarningsBtn.onclick = () => switchFarmerTab("earnings");
  if (statDeliveredRevenue) {
    const statCardEl = statDeliveredRevenue.closest(".stat-card");
    if (statCardEl) {
      statCardEl.style.cursor = "pointer";
      statCardEl.title = "Click to view sales revenue earnings chart";
      statCardEl.onclick = () => switchFarmerTab("earnings");
    }
  }

  // Setup Live Market Price Suggestion & Hint on Add Listing Form
  const cropInput = document.getElementById("cropName");
  const unitSelect = document.getElementById("cropUnit");
  const categorySelect = document.getElementById("cropCategory");
  const priceInput = document.getElementById("cropPrice");

  let priceDebounceTimer = null;
  const triggerPriceCheck = () => {
    clearTimeout(priceDebounceTimer);
    priceDebounceTimer = setTimeout(() => {
      checkMarketPriceSuggestion(currentUser.id);
    }, 250);
  };

  if (cropInput) cropInput.addEventListener("input", triggerPriceCheck);
  if (unitSelect) unitSelect.addEventListener("change", triggerPriceCheck);
  if (categorySelect) categorySelect.addEventListener("change", triggerPriceCheck);
  if (priceInput) priceInput.addEventListener("input", updatePriceFeedbackHint);

  // Load Initial Data
  await refreshFarmerDashboard(currentUser.id);

  // Add Produce Form Submission
  if (addForm) {
    addForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const name = document.getElementById("cropName").value.trim();
      const category = document.getElementById("cropCategory").value;
      const quantity = parseFloat(document.getElementById("cropQuantity").value);
      const unit = document.getElementById("cropUnit").value;
      const price = parseFloat(document.getElementById("cropPrice").value);
      const location = document.getElementById("cropLocation").value.trim();
      const fileInput = document.getElementById("cropImageFile");
      const urlFallbackInput = document.getElementById("cropImageUrlFallback");
      const submitBtn = document.getElementById("submitProduceBtn");

      let isValid = true;
      if (!name) {
        showInputError("cropName", "Please enter crop name");
        isValid = false;
      } else {
        clearInputError("cropName");
      }

      if (!quantity || quantity <= 0) {
        showInputError("cropQuantity", "Quantity must be greater than 0");
        isValid = false;
      } else {
        clearInputError("cropQuantity");
      }

      if (!price || price <= 0) {
        showInputError("cropPrice", "Price must be greater than 0");
        isValid = false;
      } else {
        clearInputError("cropPrice");
      }

      if (!location) {
        showInputError("cropLocation", "Harvest location is required");
        isValid = false;
      } else {
        clearInputError("cropLocation");
      }

      if (!isValid) return;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Publishing Listing...";
      }

      // Handle Image: Upload to Supabase Storage if file selected
      let finalImageUrl = "";
      if (fileInput && fileInput.files && fileInput.files[0]) {
        try {
          const file = fileInput.files[0];
          submitBtn.textContent = "Uploading Image to Storage...";
          finalImageUrl = await window.agriMandiSupabase.uploadProduceImage(file, currentUser.id);
        } catch (uploadError) {
          console.warn("Storage upload failed, trying URL fallback:", uploadError);
          showToast(`Image upload notice: ${uploadError.message}. Using URL fallback.`, "error");
        }
      }

      if (!finalImageUrl && urlFallbackInput && urlFallbackInput.value.trim()) {
        finalImageUrl = urlFallbackInput.value.trim();
      }

      if (!finalImageUrl) {
        finalImageUrl = CATEGORY_IMAGES[category] || CATEGORY_IMAGES.Vegetables;
      }

      submitBtn.textContent = "Saving to AgriMandi API...";

      const payload = {
        name,
        category,
        quantity,
        unit,
        price,
        location,
        image: finalImageUrl
      };

      const resp = await window.agriMandiApi.produce.create(payload);

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "🌾 Publish Produce Listing";
      }

      if (resp.success) {
        showToast(`"${name}" published successfully!`);
        addForm.reset();
        await refreshFarmerDashboard(currentUser.id);
      }
    });
  }

  // Event Delegation for Farmer Produce Table (Edit & Delete)
  if (tableBody) {
    tableBody.addEventListener("click", async (e) => {
      const editBtn = e.target.closest("[data-action='edit']");
      const deleteBtn = e.target.closest("[data-action='delete']");

      if (editBtn) {
        const id = editBtn.getAttribute("data-id");
        openEditModal(id);
      } else if (deleteBtn) {
        const id = deleteBtn.getAttribute("data-id");
        await handleFarmerDelete(id, currentUser.id);
      }
    });
  }

  // Event Delegation for Farmer Orders Table (Status transitions)
  const ordersTableBody = document.getElementById("farmerOrdersTableBody");
  if (ordersTableBody) {
    ordersTableBody.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-farmer-action]");
      if (!btn) return;

      const action = btn.getAttribute("data-farmer-action");
      const orderId = btn.getAttribute("data-order-id");
      const cropName = btn.getAttribute("data-crop") || "harvest";
      if (!orderId || !action) return;

      if (action === "accept") {
        showConfirmDialog({
          title: "✓ Accept Order",
          message: `Are you sure you want to accept order #${orderId} for ${cropName}?`,
          confirmText: "Accept Order",
          isDanger: false,
          onConfirm: async () => {
            btn.disabled = true;
            const resp = await window.agriMandiApi.orders.updateStatus(orderId, "Confirmed");
            if (resp.success) {
              showToast(`Order #${orderId} accepted!`);
              await refreshFarmerDashboard(currentUser.id);
            } else {
              btn.disabled = false;
            }
          }
        });
      } else if (action === "reject") {
        showConfirmDialog({
          title: "✕ Reject Order",
          message: `Are you sure you want to reject order #${orderId}? The reserved produce stock will be restored.`,
          requireReason: true,
          reasonPlaceholder: "Enter short reason for buyer (e.g. Stock damaged by rain, out of requested grade)...",
          confirmText: "Reject Order",
          isDanger: true,
          onConfirm: async (reason) => {
            btn.disabled = true;
            const resp = await window.agriMandiApi.orders.updateStatus(orderId, "Rejected", reason);
            if (resp.success) {
              showToast(`Order #${orderId} rejected.`);
              await refreshFarmerDashboard(currentUser.id);
            } else {
              btn.disabled = false;
            }
          }
        });
      } else if (action === "dispatch") {
        showConfirmDialog({
          title: "🚚 Mark as Dispatched",
          message: `Mark order #${orderId} as dispatched? The buyer will be notified that produce is on the way.`,
          confirmText: "Mark Dispatched",
          isDanger: false,
          onConfirm: async () => {
            btn.disabled = true;
            const resp = await window.agriMandiApi.orders.updateStatus(orderId, "Dispatched");
            if (resp.success) {
              showToast(`Order #${orderId} dispatched!`);
              await refreshFarmerDashboard(currentUser.id);
            } else {
              btn.disabled = false;
            }
          }
        });
      } else if (action === "deliver") {
        showConfirmDialog({
          title: "✅ Mark Delivered",
          message: `Confirm that order #${orderId} has been successfully delivered?`,
          confirmText: "Mark Delivered",
          isDanger: false,
          onConfirm: async () => {
            btn.disabled = true;
            const resp = await window.agriMandiApi.orders.updateStatus(orderId, "Delivered");
            if (resp.success) {
              showToast(`Order #${orderId} marked as delivered!`);
              await refreshFarmerDashboard(currentUser.id);
            } else {
              btn.disabled = false;
            }
          }
        });
      }
    });
  }

  initEditModal(currentUser.id);
}

// ------------------------------------------------------------------------------
// Market Price Suggestions & Trend Chart Logic
// ------------------------------------------------------------------------------
let currentMarketBenchmark = null;

async function checkMarketPriceSuggestion(farmerId) {
  const cropInput = document.getElementById("cropName");
  const unitSelect = document.getElementById("cropUnit");
  const suggestionBox = document.getElementById("marketPriceSuggestionBox");
  if (!cropInput || !suggestionBox) return;

  const crop = cropInput.value.trim();
  const unit = unitSelect ? unitSelect.value : "Kg";

  if (!crop || crop.length < 2) {
    suggestionBox.style.display = "none";
    currentMarketBenchmark = null;
    updatePriceFeedbackHint();
    return;
  }

  try {
    const resp = await window.agriMandiApi.marketPrices.get({
      crop,
      unit,
      exclude_farmer_id: farmerId
    });

    if (resp.success && resp.data) {
      currentMarketBenchmark = resp.data;
      suggestionBox.style.display = "block";
      if (resp.data.hasEnoughData) {
        suggestionBox.innerHTML = `
          <span>📊</span> <strong>Market price for ${escapeHtml(crop)}:</strong>
          average <strong>₹${resp.data.average}/${escapeHtml(resp.data.unit)}</strong>, 
          range <strong>₹${resp.data.min}-${resp.data.max}/${escapeHtml(resp.data.unit)}</strong> 
          <span style="color: var(--text-muted); font-size: 0.8rem;">(based on ${resp.data.count} listings)</span>
        `;
      } else {
        suggestionBox.innerHTML = `
          <span>ℹ️</span> <strong>Market price for ${escapeHtml(crop)}:</strong>
          <span style="color: var(--text-muted);">Not enough data yet (based on ${resp.data.count} listing${resp.data.count === 1 ? '' : 's'})</span>
        `;
      }
      updatePriceFeedbackHint();
    }
  } catch (err) {
    console.warn("Market price suggestion check failed:", err);
  }
}

function updatePriceFeedbackHint() {
  const priceInput = document.getElementById("cropPrice");
  const hintEl = document.getElementById("cropPriceFeedbackHint");
  if (!priceInput || !hintEl) return;

  const val = parseFloat(priceInput.value);
  if (!currentMarketBenchmark || !currentMarketBenchmark.hasEnoughData || isNaN(val) || val <= 0) {
    hintEl.style.display = "none";
    hintEl.textContent = "";
    return;
  }

  const { average, min, max, unit } = currentMarketBenchmark;
  hintEl.style.display = "block";

  if (val >= min && val <= max) {
    hintEl.className = "price-hint-text price-hint-green";
    hintEl.textContent = `✓ Your price is within market range (₹${min} - ₹${max}/${unit})`;
  } else if (val > max) {
    const pct = Math.round(((val - average) / average) * 100);
    hintEl.className = "price-hint-text price-hint-orange";
    hintEl.textContent = `▲ Your price is ${pct}% above market average (₹${average}/${unit})`;
  } else {
    const pct = Math.round(((average - val) / average) * 100);
    hintEl.className = "price-hint-text price-hint-blue";
    hintEl.textContent = `▼ Your price is ${pct}% below market average (₹${average}/${unit})`;
  }
}

let currentMarketCrop = "";
let currentMarketPeriod = "month";

async function initMarketTrendsView() {
  const select = document.getElementById("marketChartCropSelect");
  const weekBtn = document.getElementById("marketPeriodWeekBtn");
  const monthBtn = document.getElementById("marketPeriodMonthBtn");
  if (!select) return;

  try {
    const listResp = await window.agriMandiApi.marketPrices.get();
    if (listResp.success && listResp.data && listResp.data.crops) {
      const crops = listResp.data.crops;
      select.innerHTML = crops.map(c => `
        <option value="${escapeHtml(c.name)}">${escapeHtml(c.name)} (${escapeHtml(c.category)})</option>
      `).join("");

      if (crops.length > 0 && !currentMarketCrop) {
        currentMarketCrop = crops[0].name;
        select.value = currentMarketCrop;
      }
    }
  } catch (e) {
    console.warn("Could not load crops list for market chart:", e);
  }

  select.onchange = () => {
    currentMarketCrop = select.value;
    renderMarketChart(currentMarketCrop, currentMarketPeriod);
  };

  if (weekBtn && monthBtn) {
    weekBtn.onclick = () => {
      currentMarketPeriod = "week";
      weekBtn.className = "btn btn-primary btn-sm";
      monthBtn.className = "btn btn-outline btn-sm";
      renderMarketChart(currentMarketCrop, currentMarketPeriod);
    };

    monthBtn.onclick = () => {
      currentMarketPeriod = "month";
      monthBtn.className = "btn btn-primary btn-sm";
      weekBtn.className = "btn btn-outline btn-sm";
      renderMarketChart(currentMarketCrop, currentMarketPeriod);
    };
  }

  if (currentMarketCrop) {
    await renderMarketChart(currentMarketCrop, currentMarketPeriod);
  }
}

async function renderMarketChart(crop, period) {
  const container = document.getElementById("marketChartContainer");
  const avgEl = document.getElementById("marketStatAvg");
  const minEl = document.getElementById("marketStatMin");
  const maxEl = document.getElementById("marketStatMax");
  const countEl = document.getElementById("marketStatCount");
  if (!container) return;

  container.innerHTML = `
    <div class="loading-spinner"></div>
    <p style="margin-top: 10px; color: var(--text-muted); font-size: 0.9rem;">Updating chart for ${escapeHtml(crop)}...</p>
  `;

  try {
    const resp = await window.agriMandiApi.marketPrices.get({ crop, period });
    if (!resp.success || !resp.data) {
      container.innerHTML = `<p style="color: var(--text-muted);">Failed to load chart data.</p>`;
      return;
    }

    const d = resp.data;
    if (avgEl) avgEl.textContent = d.average ? `₹${d.average}/${d.unit}` : "N/A";
    if (minEl) minEl.textContent = d.min ? `₹${d.min}/${d.unit}` : "N/A";
    if (maxEl) maxEl.textContent = d.max ? `₹${d.max}/${d.unit}` : "N/A";
    if (countEl) countEl.textContent = `${d.count} listings`;

    const chartData = d.chartData || [];
    if (chartData.length === 0 || !d.hasEnoughData) {
      container.innerHTML = `
        <div style="text-align: center; padding: 30px 10px; color: var(--text-muted);">
          <div style="font-size: 2rem; margin-bottom: 8px;">📊</div>
          <strong>Not enough data yet</strong>
          <p style="font-size: 0.85rem; margin-top: 4px;">At least 3 listings required to compute market averages and chart bars.</p>
        </div>
      `;
      return;
    }

    // Generate responsive SVG Bar Chart
    const svgWidth = 600;
    const svgHeight = 220;
    const paddingLeft = 40;
    const paddingRight = 20;
    const paddingTop = 30;
    const paddingBottom = 40;
    const plotWidth = svgWidth - paddingLeft - paddingRight;
    const plotHeight = svgHeight - paddingTop - paddingBottom;

    const maxVal = Math.max(...chartData.map(item => item.average)) * 1.15 || 100;
    const barWidth = Math.min(48, Math.max(20, (plotWidth / chartData.length) - 16));

    const barsSvg = chartData.map((item, idx) => {
      const x = paddingLeft + (idx * (plotWidth / chartData.length)) + ((plotWidth / chartData.length - barWidth) / 2);
      const barH = (item.average / maxVal) * plotHeight;
      const y = paddingTop + plotHeight - barH;
      return `
        <g class="chart-bar-group">
          <rect 
            class="chart-bar-rect" 
            x="${x}" 
            y="${y}" 
            width="${barWidth}" 
            height="${barH}" 
          >
            <title>${escapeHtml(item.label)}: ₹${item.average}/${escapeHtml(d.unit)} (${item.count} listings)</title>
          </rect>
          <text class="chart-value-text" x="${x + barWidth / 2}" y="${y - 6}">₹${item.average}</text>
          <text class="chart-label-text" x="${x + barWidth / 2}" y="${paddingTop + plotHeight + 18}">${escapeHtml(item.label)}</text>
        </g>
      `;
    }).join("");

    container.innerHTML = `
      <svg class="market-chart-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" preserveAspectRatio="xMidYMid meet">
        <!-- Grid reference lines -->
        <line x1="${paddingLeft}" y1="${paddingTop}" x2="${svgWidth - paddingRight}" y2="${paddingTop}" class="chart-grid-line" />
        <line x1="${paddingLeft}" y1="${paddingTop + plotHeight / 2}" x2="${svgWidth - paddingRight}" y2="${paddingTop + plotHeight / 2}" class="chart-grid-line" />
        <line x1="${paddingLeft}" y1="${paddingTop + plotHeight}" x2="${svgWidth - paddingRight}" y2="${paddingTop + plotHeight}" stroke="var(--border-color)" stroke-width="1.5" />
        
        <!-- Bars and labels -->
        ${barsSvg}
      </svg>
      <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 8px; text-align: center;">
        Price trend based on listing creation date • Hover over bars for details
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<p style="color: var(--text-muted);">Error rendering market price chart.</p>`;
  }
}

// ==============================================================================
// FARMER EARNINGS BAR CHART & METRICS (Feature 6)
// ==============================================================================

let currentEarningsPeriod = "weekly";

async function initFarmerEarningsView() {
  const weeklyBtn = document.getElementById("earningsWeeklyBtn");
  const dailyBtn = document.getElementById("earningsDailyBtn");
  if (!weeklyBtn || !dailyBtn) return;

  weeklyBtn.onclick = () => {
    currentEarningsPeriod = "weekly";
    weeklyBtn.className = "btn btn-primary btn-sm";
    dailyBtn.className = "btn btn-outline btn-sm";
    loadFarmerEarnings();
  };

  dailyBtn.onclick = () => {
    currentEarningsPeriod = "daily";
    dailyBtn.className = "btn btn-primary btn-sm";
    weeklyBtn.className = "btn btn-outline btn-sm";
    loadFarmerEarnings();
  };

  await loadFarmerEarnings();
}

async function loadFarmerEarnings() {
  const container = document.getElementById("farmerEarningsChartContainer");
  const totalEl = document.getElementById("earningsPeriodTotal");
  const ordersEl = document.getElementById("earningsPeriodOrders");
  const cropEl = document.getElementById("earningsBestCrop");
  if (!container) return;

  container.innerHTML = `
    <div class="loading-spinner"></div>
    <p style="margin-top: 10px; color: var(--text-muted); font-size: 0.9rem;">Aggregating delivered sales revenue...</p>
  `;

  try {
    const resp = await window.agriMandiApi.farmer.getEarnings(currentEarningsPeriod);
    if (!resp.success) {
      container.innerHTML = `<p style="color: var(--text-muted);">Failed to load sales earnings: ${escapeHtml(resp.error)}</p>`;
      return;
    }

    const items = Array.isArray(resp.data) ? resp.data : (resp.chart || []);
    const totalEarnings = resp.totalEarnings || 0;
    const totalOrders = resp.totalOrders || 0;
    const bestCrop = resp.bestSellingCrop || "None";
    const hasDelivered = resp.hasDeliveredOrders;

    if (totalEl) totalEl.textContent = formatCurrency(totalEarnings);
    if (ordersEl) ordersEl.textContent = totalOrders;
    if (cropEl) cropEl.textContent = bestCrop;

    if (!hasDelivered || totalEarnings === 0 || items.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 30px; text-align: center;">
          <div style="font-size: 2.5rem; margin-bottom: 8px;">💰</div>
          <h3 style="margin: 0 0 6px;">No delivered orders yet</h3>
          <p style="color: var(--text-muted); margin: 0; font-size: 0.9rem;">
            Sales earnings and chart bars will appear once orders are marked as Delivered.
          </p>
        </div>
      `;
      return;
    }

    // Build SVG Bar Chart with Tooltips
    const svgWidth = 640;
    const svgHeight = 240;
    const paddingLeft = 50;
    const paddingRight = 20;
    const paddingTop = 30;
    const paddingBottom = 45;
    const plotWidth = svgWidth - paddingLeft - paddingRight;
    const plotHeight = svgHeight - paddingTop - paddingBottom;

    const maxVal = Math.max(...items.map(d => d.amount), 100) * 1.2;
    const barCount = items.length;
    const totalBarSlot = plotWidth / barCount;
    const barWidth = Math.min(42, totalBarSlot * 0.65);

    // Grid lines (3 horizontal lines)
    let gridLinesSvg = "";
    for (let i = 0; i <= 3; i++) {
      const yVal = (plotHeight / 3) * i;
      const amountVal = Math.round(maxVal - (maxVal / 3) * i);
      gridLinesSvg += `
        <line x1="${paddingLeft}" y1="${paddingTop + yVal}" x2="${svgWidth - paddingRight}" y2="${paddingTop + yVal}" class="chart-grid-line" />
        <text x="${paddingLeft - 8}" y="${paddingTop + yVal + 4}" class="chart-label-text" style="text-anchor: end; font-size: 10px;">
          ₹${amountVal >= 1000 ? (amountVal / 1000).toFixed(1) + 'k' : amountVal}
        </text>
      `;
    }

    // Bars
    let barsSvg = "";
    items.forEach((item, index) => {
      const slotCenter = paddingLeft + (index + 0.5) * totalBarSlot;
      const x = slotCenter - barWidth / 2;
      const barHeight = Math.max(4, (item.amount / maxVal) * plotHeight);
      const y = paddingTop + plotHeight - barHeight;

      const formattedAmt = formatCurrency(item.amount);
      const tooltipText = `${escapeHtml(item.label)}: ${formattedAmt} (${item.orders} order${item.orders === 1 ? '' : 's'})`;

      barsSvg += `
        <g class="chart-bar-group">
          <rect 
            class="chart-bar-rect" 
            x="${x}" 
            y="${y}" 
            width="${barWidth}" 
            height="${barHeight}" 
            rx="4"
            data-label="${escapeHtml(item.label)}"
            data-amount="${formattedAmt}"
            data-orders="${item.orders}"
            tabindex="0"
          >
            <title>${tooltipText}</title>
          </rect>
          ${item.amount > 0 ? `
            <text class="chart-value-text" x="${slotCenter}" y="${y - 8}" style="font-size: 10px;">
              ₹${item.amount >= 1000 ? (item.amount / 1000).toFixed(1) + 'k' : Math.round(item.amount)}
            </text>
          ` : ''}
          <text class="chart-label-text" x="${slotCenter}" y="${svgHeight - paddingBottom + 18}" style="font-size: 11px;">
            ${escapeHtml(item.label)}
          </text>
        </g>
      `;
    });

    container.innerHTML = `
      <div id="chartTooltip" class="earnings-tooltip"></div>
      <svg class="market-chart-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" preserveAspectRatio="xMidYMid meet">
        ${gridLinesSvg}
        ${barsSvg}
      </svg>
      <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 8px; text-align: center;">
        Sales revenue from delivered orders • Hover over bars for exact amount
      </div>
    `;

    // Interactive Floating Tooltip on Hover
    const tooltip = document.getElementById("chartTooltip");
    const bars = container.querySelectorAll(".chart-bar-rect");
    bars.forEach(bar => {
      const showTooltip = (e) => {
        if (!tooltip) return;
        const rect = bar.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const label = bar.getAttribute("data-label");
        const amount = bar.getAttribute("data-amount");
        const orders = bar.getAttribute("data-orders");

        tooltip.innerHTML = `<strong>${label}</strong><br/>Revenue: <strong>${amount}</strong> (${orders} order${orders === '1' ? '' : 's'})`;
        tooltip.style.left = `${(rect.left + rect.width / 2) - containerRect.left}px`;
        tooltip.style.top = `${rect.top - containerRect.top - 10}px`;
        tooltip.style.opacity = "1";
      };

      const hideTooltip = () => {
        if (tooltip) tooltip.style.opacity = "0";
      };

      bar.addEventListener("mouseenter", showTooltip);
      bar.addEventListener("mousemove", showTooltip);
      bar.addEventListener("mouseleave", hideTooltip);
      bar.addEventListener("focus", showTooltip);
      bar.addEventListener("blur", hideTooltip);
    });

  } catch (err) {
    console.error("Error loading farmer earnings chart:", err);
    container.innerHTML = `<p style="color: var(--text-muted);">Error communicating with server.</p>`;
  }
}

/**
 * Loads and refreshes farmer metrics, listings, and incoming orders from the API
 */
async function refreshFarmerDashboard(farmerId) {
  const tableBody = document.getElementById("farmerProduceTableBody");
  const ordersTableBody = document.getElementById("farmerOrdersTableBody");
  if (tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 30px; color: var(--text-muted);">
          Loading your active listings...
        </td>
      </tr>
    `;
  }

  // 1. Fetch Farmer Produce
  const produceResp = await window.agriMandiApi.produce.list({ farmer_id: farmerId, limit: 50 });
  currentFarmerProduce = (produceResp.success && produceResp.data) ? produceResp.data : [];

  // 2. Fetch Farmer Orders
  const ordersResp = await window.agriMandiApi.orders.list();
  currentFarmerOrders = (ordersResp.success && ordersResp.data) ? ordersResp.data : [];

  // Sort orders: New/Pending orders at top, followed by date
  currentFarmerOrders.sort((a, b) => {
    if (a.status === "Pending" && b.status !== "Pending") return -1;
    if (b.status === "Pending" && a.status !== "Pending") return 1;
    const dateA = new Date(a.createdAt || a.orderDate || 0);
    const dateB = new Date(b.createdAt || b.orderDate || 0);
    return dateB - dateA;
  });

  // Update Stats Cards
  const countEl = document.getElementById("statTotalListings");
  const qtyEl = document.getElementById("statTotalQuantity");
  const ordersCountEl = document.getElementById("statTotalOrders");
  const revenueEl = document.getElementById("statTotalRevenue");
  const ordersBadge = document.getElementById("ordersCountBadge");
  const pendingBadge = document.getElementById("ordersPendingBadge");

  if (countEl) countEl.textContent = currentFarmerProduce.length;
  if (qtyEl) {
    const totalVolume = currentFarmerProduce.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    qtyEl.textContent = `${totalVolume.toLocaleString()} units`;
  }
  if (ordersCountEl) ordersCountEl.textContent = currentFarmerOrders.length;
  if (ordersBadge) ordersBadge.textContent = currentFarmerOrders.length;

  // Pending count badge on Orders Tab
  const pendingOrdersCount = currentFarmerOrders.filter(o => o.status === "Pending").length;
  if (pendingBadge) {
    if (pendingOrdersCount > 0) {
      pendingBadge.textContent = `${pendingOrdersCount} waiting`;
      pendingBadge.style.display = "inline-flex";
    } else {
      pendingBadge.style.display = "none";
    }
  }

  if (revenueEl) {
    const deliveredRevenue = currentFarmerOrders
      .filter(o => o.status === "Delivered")
      .reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);
    revenueEl.textContent = formatCurrency(deliveredRevenue);
  }

  // 3. Fetch Farmer Reviews & Rating Aggregate
  try {
    const farmerRevResp = await window.agriMandiApi.reviews.getForFarmer(farmerId, 5);
    const farmerReviews = (farmerRevResp.success && farmerRevResp.data) ? farmerRevResp.data : { reviews: [], average: 0, count: 0 };

    const overallBadgeEl = document.getElementById("farmerOverallRatingBadge");
    if (overallBadgeEl) {
      overallBadgeEl.innerHTML = renderRatingBadge(farmerReviews.average, farmerReviews.count);
    }

    const latestReviewsListEl = document.getElementById("farmerLatestReviewsList");
    if (latestReviewsListEl) {
      if (!farmerReviews.reviews || farmerReviews.reviews.length === 0) {
        latestReviewsListEl.innerHTML = `
          <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 0.9rem;">
            No reviews yet. As buyers receive their delivered orders, verified ratings will appear here.
          </div>
        `;
      } else {
        latestReviewsListEl.innerHTML = farmerReviews.reviews.map(rev => {
          const firstName = rev.buyerName ? escapeHtml(rev.buyerName.split(" ")[0]) : "Verified Buyer";
          const stars = "★".repeat(Math.max(1, Math.min(5, rev.rating))) + "☆".repeat(Math.max(0, 5 - rev.rating));
          const comment = rev.comment ? escapeHtml(rev.comment) : `<em style="color: var(--text-muted);">No written comment.</em>`;
          return `
            <div style="padding: 12px; border-bottom: 1px solid var(--border-light); display: flex; flex-direction: column; gap: 4px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: 700; font-size: 0.9rem; color: var(--text-main);">👤 ${firstName}</span>
                <span style="font-size: 0.78rem; color: var(--text-muted);">${formatDateTime(rev.createdAt)}</span>
              </div>
              <div style="color: var(--accent); font-size: 0.9rem;">${stars}</div>
              <div style="font-size: 0.88rem; color: var(--text-main); margin-top: 2px;">${comment}</div>
            </div>
          `;
        }).join("");
      }
    }
  } catch (err) {
    console.warn("Could not load farmer reviews:", err);
  }

  // Render Produce Table
  renderFarmerProduceTable();

  // Render Orders Table
  renderFarmerOrdersTable();
}

function renderFarmerProduceTable() {
  const tableBody = document.getElementById("farmerProduceTableBody");
  if (!tableBody) return;

  if (currentFarmerProduce.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          No produce listed yet. Use the form on the left to add your first harvest!
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = currentFarmerProduce.map(item => `
    <tr id="row-${escapeHtml(item.id)}">
      <td>
        <div class="crop-cell">
          <img 
            src="${sanitizeImageUrl(item.image, item.category)}" 
            alt="${escapeHtml(item.name)}" 
            class="crop-thumb" 
            onerror="this.src='${CATEGORY_IMAGES.Vegetables}'" 
          />
          <div class="crop-info-text">
            <strong>${escapeHtml(item.name)}</strong>
            <small>${escapeHtml(item.category)}</small>
            <div style="margin-top: 4px;">${renderRatingBadge(item.rating, item.reviewCount, false)}</div>
          </div>
        </div>
      </td>
      <td>
        <span class="badge badge-green">${escapeHtml(item.category)}</span>
      </td>
      <td>
        <strong>${item.quantity}</strong> ${escapeHtml(item.unit)}
      </td>
      <td>
        <strong style="color: var(--primary);">${formatCurrency(item.price)}</strong> / ${escapeHtml(item.unit)}
      </td>
      <td>
        <span style="color: var(--text-muted); font-size: 0.9rem;">📍 ${escapeHtml(item.location)}</span>
      </td>
      <td style="text-align: right;">
        <div class="action-buttons" style="justify-content: flex-end;">
          <button class="btn btn-sm btn-outline" data-action="edit" data-id="${escapeHtml(item.id)}" title="Edit Listing">
            ✏️ Edit
          </button>
          <button class="btn btn-sm btn-danger" data-action="delete" data-id="${escapeHtml(item.id)}" title="Delete Listing">
            🗑️ Delete
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

function renderFarmerOrdersTable() {
  const ordersTableBody = document.getElementById("farmerOrdersTableBody");
  if (!ordersTableBody) return;

  if (currentFarmerOrders.length === 0) {
    ordersTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          No customer orders received yet. Active marketplace listings will appear here when purchased.
        </td>
      </tr>
    `;
    return;
  }

  ordersTableBody.innerHTML = currentFarmerOrders.map(order => {
    const isUnpaidOnline = (order.paymentMethod === "online" && order.paymentStatus !== "paid");
    let actionsHtml = "";
    if (order.status === "Pending") {
      actionsHtml = `
        <div style="display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap;">
          ${isUnpaidOnline
            ? `<button class="btn btn-sm btn-outline" disabled title="Waiting for buyer to complete online payment">⏳ Awaiting Payment</button>`
            : `<button class="btn btn-sm btn-primary" data-farmer-action="accept" data-order-id="${escapeHtml(order.orderId)}" data-crop="${escapeHtml(order.produceName)}">✓ Accept</button>`
          }
          <button class="btn btn-sm btn-danger" data-farmer-action="reject" data-order-id="${escapeHtml(order.orderId)}" data-crop="${escapeHtml(order.produceName)}">
            ✕ Reject
          </button>
        </div>
      `;
    } else if (order.status === "Confirmed") {
      actionsHtml = `
        <button class="btn btn-sm btn-primary" data-farmer-action="dispatch" data-order-id="${escapeHtml(order.orderId)}" data-crop="${escapeHtml(order.produceName)}">
          🚚 Mark as Dispatched
        </button>
      `;
    } else if (order.status === "Dispatched") {
      actionsHtml = `
        <button class="btn btn-sm btn-primary" data-farmer-action="deliver" data-order-id="${escapeHtml(order.orderId)}" data-crop="${escapeHtml(order.produceName)}">
          ✅ Mark Delivered
        </button>
      `;
    } else if (order.status === "Delivered") {
      actionsHtml = `<span style="color: var(--primary); font-size: 0.85rem; font-weight: 700;">Delivered ✓</span>`;
    } else if (order.status === "Rejected") {
      actionsHtml = `
        <span style="color: var(--danger); font-size: 0.85rem; font-weight: 600;">Rejected</span>
        ${order.rejectionReason ? `<br/><small style="color: var(--text-muted); font-size: 0.75rem;">"${escapeHtml(order.rejectionReason)}"</small>` : ''}
      `;
    } else {
      actionsHtml = `<span style="color: var(--text-muted); font-size: 0.85rem;">Cancelled</span>`;
    }

    return `
      <tr>
        <td>
          <strong>#${escapeHtml(order.orderId)}</strong><br/>
          <small style="color: var(--text-muted);">${escapeHtml(order.orderDate)}</small>
        </td>
        <td>
          <strong>${escapeHtml(order.produceName)}</strong>
        </td>
        <td>
          ${order.quantity} ${escapeHtml(order.unit)}
        </td>
        <td>
          <strong style="color: var(--primary);">${formatCurrency(order.totalPrice)}</strong><br/>
          <div style="margin-top: 4px;">${getPaymentBadge(order)}</div>
        </td>
        <td>
          <strong>${escapeHtml(order.buyerName)}</strong><br/>
          <small style="color: var(--text-muted);">${escapeHtml(order.deliveryAddress)}</small>
        </td>
        <td>
          ${getStatusBadge(order.status)}
        </td>
        <td style="text-align: right;">
          ${actionsHtml}
        </td>
      </tr>
    `;
  }).join("");
}

async function handleFarmerDelete(produceId, farmerId) {
  const item = currentFarmerProduce.find(p => p.id === produceId);
  const name = item ? item.name : "this item";
  if (!confirm(`Are you sure you want to remove "${name}" from your listings?`)) {
    return;
  }

  const resp = await window.agriMandiApi.produce.delete(produceId);
  if (resp.success) {
    showToast(`"${name}" removed successfully.`);
    await refreshFarmerDashboard(farmerId);
  }
}

function initEditModal(farmerId) {
  const modal = document.getElementById("editModal");
  const editForm = document.getElementById("editProduceForm");
  const closeBtn = document.getElementById("closeEditModal");
  const cancelBtn = document.getElementById("cancelEditModal");

  if (!modal || !editForm) return;

  const closeModal = () => modal.classList.remove("active");
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("editProduceId").value;
    const saveBtn = document.getElementById("saveEditBtn");

    const updates = {
      name: document.getElementById("editCropName").value.trim(),
      category: document.getElementById("editCropCategory").value,
      quantity: parseFloat(document.getElementById("editCropQuantity").value),
      unit: document.getElementById("editCropUnit").value,
      price: parseFloat(document.getElementById("editCropPrice").value),
      location: document.getElementById("editCropLocation").value.trim()
    };

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }

    const resp = await window.agriMandiApi.produce.update(id, updates);

    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save Changes";
    }

    if (resp.success) {
      closeModal();
      showToast(`Updated "${updates.name}" successfully!`);
      await refreshFarmerDashboard(farmerId);
    }
  });
}

function openEditModal(id) {
  const modal = document.getElementById("editModal");
  if (!modal) return;

  const item = currentFarmerProduce.find(i => i.id === id);
  if (!item) return;

  document.getElementById("editProduceId").value = item.id;
  document.getElementById("editCropName").value = item.name;
  document.getElementById("editCropCategory").value = item.category;
  document.getElementById("editCropQuantity").value = item.quantity;
  document.getElementById("editCropUnit").value = item.unit;
  document.getElementById("editCropPrice").value = item.price;
  document.getElementById("editCropLocation").value = item.location;

  modal.classList.add("active");
}

// ==============================================================================
// 4. BUYER DASHBOARD LOGIC (Marketplace, Filters, Purchase Modal)
// ==============================================================================

let buyerProduceList = [];
let buyerPagination = { page: 1, limit: 12, total: 0 };
let activePurchaseProduce = null;

/**
 * Feature 7: Search with Suggestions & Autocomplete
 * - 250ms debouncing
 * - Suggestions grouped: Crop names -> Farmer names -> Locations (up to 6)
 * - Matching part bolded
 * - Keyboard navigation (ArrowDown, ArrowUp, Enter, Escape)
 * - Recent searches (last 5 in localStorage) when focused and empty with Clear button
 * - Empty state: "No results, try another word"
 * - Mobile friendly tap / touch support
 */
function initSearchSuggestions() {
  const searchInput = document.getElementById("searchInput");
  const dropdown = document.getElementById("searchSuggestionsDropdown");
  const wrapper = document.getElementById("searchBoxWrapper");
  if (!searchInput || !dropdown) return;

  const RECENT_KEY = "agrimandi_recent_searches";
  let activeIndex = -1;
  let currentSuggestions = [];
  let debounceTimeout = null;

  function getRecentSearches() {
    try {
      const data = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function addRecentSearch(term) {
    if (!term || !term.trim()) return;
    const clean = term.trim();
    let recents = getRecentSearches().filter(item => item.toLowerCase() !== clean.toLowerCase());
    recents.unshift(clean);
    if (recents.length > 5) recents = recents.slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recents));
  }

  function clearRecentSearches() {
    localStorage.removeItem(RECENT_KEY);
    hideDropdown();
  }

  function hideDropdown() {
    dropdown.style.display = "none";
    dropdown.innerHTML = "";
    activeIndex = -1;
    currentSuggestions = [];
  }

  function highlightMatches(text, query, matchedTerms = []) {
    const escapedText = escapeHtml(text);
    const terms = [query, ...(matchedTerms || [])]
      .filter(t => t && t.trim().length > 0)
      .map(t => t.trim());

    if (terms.length === 0) return escapedText;

    // Build regex to match terms case-insensitively
    const escapedTerms = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const regex = new RegExp(`(${escapedTerms.join("|")})`, "gi");
    return escapedText.replace(regex, "<b>$1</b>");
  }

  function renderRecentSearches() {
    const recents = getRecentSearches();
    if (recents.length === 0) {
      hideDropdown();
      return;
    }

    currentSuggestions = recents.map(r => ({ type: "recent", value: r, label: r }));
    activeIndex = -1;

    dropdown.innerHTML = `
      <div class="search-suggestion-header">
        <span>🕒 ${t("marketplace.recentSearches") || "Recent Searches"}</span>
        <button type="button" class="search-suggestion-clear-btn" id="clearRecentSearchesBtn">${t("marketplace.clearAll") || "Clear All"}</button>
      </div>
      ${recents.map((item, idx) => `
        <div class="search-suggestion-item" data-index="${idx}" data-value="${escapeHtml(item)}">
          <span>🕒</span>
          <span style="flex: 1;">${escapeHtml(item)}</span>
          <span class="search-suggestion-badge">Recent</span>
        </div>
      `).join("")}
    `;

    const clearBtn = document.getElementById("clearRecentSearchesBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        clearRecentSearches();
      });
    }

    dropdown.style.display = "block";
  }

  function renderSuggestions(suggestions, query, matchedTerms) {
    currentSuggestions = suggestions;
    activeIndex = -1;

    if (!suggestions || suggestions.length === 0) {
      dropdown.innerHTML = `
        <div class="search-suggestion-empty">
          <div style="font-size: 1.2rem; margin-bottom: 4px;">🔍</div>
          <div>${t("marketplace.noResults") || "No results, try another word"}</div>
        </div>
      `;
      dropdown.style.display = "block";
      return;
    }

    dropdown.innerHTML = suggestions.map((item, idx) => {
      let icon = "🌾";
      let badge = "Crop";
      if (item.type === "farmer") {
        icon = "👨‍🌾";
        badge = "Farmer";
      } else if (item.type === "location") {
        icon = "📍";
        badge = "Location";
      }

      const highlightedText = highlightMatches(item.label || item.value, query, matchedTerms);

      return `
        <div class="search-suggestion-item" data-index="${idx}" data-value="${escapeHtml(item.value)}">
          <span>${icon}</span>
          <span style="flex: 1;">${highlightedText}</span>
          <span class="search-suggestion-badge">${badge}</span>
        </div>
      `;
    }).join("");

    dropdown.style.display = "block";
  }

  function selectItem(value) {
    if (!value) return;
    searchInput.value = value;
    addRecentSearch(value);
    hideDropdown();
    loadMarketplaceListings(1);
  }

  // Input event: 250ms debounce
  searchInput.addEventListener("input", () => {
    clearTimeout(debounceTimeout);
    const q = searchInput.value.trim();

    if (!q) {
      renderRecentSearches();
      return;
    }

    debounceTimeout = setTimeout(async () => {
      try {
        const resp = await window.agriMandiApi.search.suggestions(q);
        if (resp && resp.success) {
          renderSuggestions(resp.data || [], q, resp.matchedTerms || []);
        } else {
          hideDropdown();
        }
      } catch (err) {
        console.warn("Search suggestions error:", err);
        hideDropdown();
      }
    }, 250);
  });

  // Focus event: show recent searches if input is empty
  searchInput.addEventListener("focus", () => {
    if (!searchInput.value.trim()) {
      renderRecentSearches();
    }
  });

  // Keyboard navigation: ArrowDown, ArrowUp, Enter, Escape
  searchInput.addEventListener("keydown", (e) => {
    const items = dropdown.querySelectorAll(".search-suggestion-item");
    if (!items.length || dropdown.style.display === "none") {
      if (e.key === "Enter") {
        const val = searchInput.value.trim();
        if (val) addRecentSearch(val);
        hideDropdown();
        loadMarketplaceListings(1);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % items.length;
      updateActiveVisual(items);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = (activeIndex - 1 + items.length) % items.length;
      updateActiveVisual(items);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < currentSuggestions.length) {
        selectItem(currentSuggestions[activeIndex].value);
      } else {
        const val = searchInput.value.trim();
        if (val) addRecentSearch(val);
        hideDropdown();
        loadMarketplaceListings(1);
      }
    } else if (e.key === "Escape") {
      hideDropdown();
    }
  });

  function updateActiveVisual(items) {
    items.forEach((item, idx) => {
      if (idx === activeIndex) {
        item.classList.add("active");
        item.scrollIntoView({ block: "nearest" });
      } else {
        item.classList.remove("active");
      }
    });
  }

  // Click & tap delegation inside dropdown
  dropdown.addEventListener("click", (e) => {
    const item = e.target.closest(".search-suggestion-item");
    if (item) {
      const val = item.getAttribute("data-value");
      selectItem(val);
    }
  });

  // Outside click closes dropdown
  document.addEventListener("click", (e) => {
    if (wrapper && !wrapper.contains(e.target)) {
      hideDropdown();
    }
  });

  return {
    hide: hideDropdown
  };
}

async function initBuyerDashboard() {
  const grid = document.getElementById("produceGrid");
  if (!grid) return;

  const searchInput = document.getElementById("searchInput");
  const categoryFilter = document.getElementById("categoryFilter");
  const locationFilter = document.getElementById("locationFilter");
  const minPriceFilter = document.getElementById("minPriceFilter");
  const maxPriceFilter = document.getElementById("maxPriceFilter");
  const resetBtn = document.getElementById("resetFiltersBtn");

  // Feature 7: Initialize search suggestions and keyboard/tap support
  const searchSuggestCtrl = initSearchSuggestions();

  // Load marketplace listings from API
  await loadMarketplaceListings(1);

  // Debounce filter updates (category, location, price, and manual input)
  let filterTimer = null;
  const triggerFilter = () => {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(() => {
      loadMarketplaceListings(1);
    }, 300);
  };

  if (searchInput) searchInput.addEventListener("input", triggerFilter);
  if (categoryFilter) categoryFilter.addEventListener("change", triggerFilter);
  if (locationFilter) locationFilter.addEventListener("change", triggerFilter);
  if (minPriceFilter) minPriceFilter.addEventListener("input", triggerFilter);
  if (maxPriceFilter) maxPriceFilter.addEventListener("input", triggerFilter);

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      if (categoryFilter) categoryFilter.value = "";
      if (locationFilter) locationFilter.value = "";
      if (minPriceFilter) minPriceFilter.value = "";
      if (maxPriceFilter) maxPriceFilter.value = "";
      if (searchSuggestCtrl && searchSuggestCtrl.hide) searchSuggestCtrl.hide();
      loadMarketplaceListings(1);
    });
  }

  // Event Delegation for "Favorite", "Buy Now", "Add to Cart", and "View Details" on cards
  grid.addEventListener("click", (e) => {
    const favBtn = e.target.closest("[data-fav-crop-id]");
    if (favBtn) {
      e.stopPropagation();
      const id = favBtn.getAttribute("data-fav-crop-id");
      toggleProduceFavorite(id, favBtn);
      return;
    }

    const detailBtn = e.target.closest("[data-detail-id]");
    if (detailBtn) {
      const id = detailBtn.getAttribute("data-detail-id");
      openProductDetailModal(id);
      return;
    }

    const buyBtn = e.target.closest("[data-buy-id]");
    if (buyBtn) {
      const id = buyBtn.getAttribute("data-buy-id");
      openPurchaseModal(id);
      return;
    }

    const cartBtn = e.target.closest("[data-cart-id]");
    if (cartBtn) {
      const id = cartBtn.getAttribute("data-cart-id");
      const item = buyerProduceList.find(p => String(p.id) === String(id));
      if (item) {
        addToCart(item, 1);
      }
    }
  });

  // Purchase Modal Form bindings
  initPurchaseModal();
  initProductDetailModalHandlers();
}

async function loadMarketplaceListings(page = 1) {
  const grid = document.getElementById("produceGrid");
  const resultsCount = document.getElementById("resultsCount");
  if (!grid) return;

  grid.innerHTML = `
    <div style="grid-column: 1 / -1; text-align: center; padding: 48px 0; color: var(--text-muted);">
      <div style="font-size: 2rem; margin-bottom: 8px;">🌾</div>
      Loading fresh harvests directly from growers...
    </div>
  `;

  const searchInput = document.getElementById("searchInput");
  const categoryFilter = document.getElementById("categoryFilter");
  const locationFilter = document.getElementById("locationFilter");
  const minPriceFilter = document.getElementById("minPriceFilter");
  const maxPriceFilter = document.getElementById("maxPriceFilter");

  const queryParams = {
    page: page,
    limit: buyerPagination.limit,
    search: searchInput ? searchInput.value.trim() : "",
    category: categoryFilter ? categoryFilter.value : "",
    location: locationFilter ? locationFilter.value.trim() : "",
    min_price: minPriceFilter && minPriceFilter.value ? minPriceFilter.value : "",
    max_price: maxPriceFilter && maxPriceFilter.value ? maxPriceFilter.value : ""
  };

  const resp = await window.agriMandiApi.produce.list(queryParams);

  if (!resp.success) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">⚠️</div>
        <h3>Failed to load listings</h3>
        <p>${escapeHtml(resp.error)}</p>
      </div>
    `;
    return;
  }

  buyerProduceList = resp.data || [];
  buyerPagination.page = resp.page || page;
  buyerPagination.total = resp.total || buyerProduceList.length;

  if (resultsCount) {
    resultsCount.textContent = `Showing ${buyerProduceList.length} of ${buyerPagination.total} listing${buyerPagination.total === 1 ? '' : 's'}`;
  }

  populateLocationOptions(buyerProduceList);
  renderBuyerCards(buyerProduceList);
  renderPaginationControls();
}

function populateLocationOptions(items) {
  const locationSelect = document.getElementById("locationFilter");
  if (!locationSelect || locationSelect.options.length > 1) return;

  const locations = new Set();
  items.forEach(item => {
    if (item.location) {
      const parts = item.location.split(",");
      const region = parts[parts.length - 1].trim();
      if (region) locations.add(region);
    }
  });

  locations.forEach(region => {
    const opt = document.createElement("option");
    opt.value = region;
    opt.textContent = region;
    locationSelect.appendChild(opt);
  });
}

function renderBuyerCards(items) {
  const grid = document.getElementById("produceGrid");
  if (!grid) return;

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">🌾</div>
        <h3>No produce matches your search</h3>
        <p>Try searching for a different crop name, change the category filter, or reset your filters.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = items.map(item => {
    const isFav = buyerFavorites.produceIds && buyerFavorites.produceIds.has(String(item.id));
    return `
    <div class="produce-card">
      <div class="produce-card-img-wrapper" data-detail-id="${escapeHtml(item.id)}" style="cursor: pointer;" title="Click to view harvest details and reviews">
        <button type="button" class="card-fav-btn ${isFav ? 'active' : ''}" data-fav-crop-id="${escapeHtml(item.id)}" title="${isFav ? 'Remove from Saved' : 'Save to Favorites'}" aria-label="Favorite">
          ${isFav ? '❤️' : '🤍'}
        </button>
        <img 
          src="${sanitizeImageUrl(item.image, item.category)}" 
          alt="${escapeHtml(item.name)}" 
          class="produce-card-img" 
          onerror="this.src='${CATEGORY_IMAGES.Vegetables}'" 
        />
        <span class="badge badge-green card-category-badge">${escapeHtml(item.category)}</span>
      </div>
      <div class="produce-card-body">
        <h3 class="produce-card-title" data-detail-id="${escapeHtml(item.id)}" style="cursor: pointer;" title="Click to view details and reviews">${escapeHtml(item.name)}</h3>
        <div class="produce-meta-row">
          <span>👨‍🌾 ${escapeHtml(item.farmerName || 'Verified Farmer')}</span>
          <span>•</span>
          <span>📍 ${escapeHtml(item.location)}</span>
        </div>
        <div class="produce-rating-row" style="margin: 6px 0;" data-detail-id="${escapeHtml(item.id)}" role="button" tabindex="0" title="View verified buyer reviews">
          ${renderRatingBadge(item.rating, item.reviewCount)}
        </div>
        <div class="produce-details-box">
          <div>
            <div class="price-tag">${formatCurrency(item.price)} <small>/ ${escapeHtml(item.unit)}</small></div>
          </div>
          <div class="stock-tag">
            Available: <strong>${item.quantity} ${escapeHtml(item.unit)}</strong>
          </div>
        </div>
        <div class="produce-card-actions">
          <button type="button" class="btn-add-cart" data-cart-id="${escapeHtml(item.id)}" ${item.quantity <= 0 ? 'disabled' : ''} title="Add to Cart">
            🛒 Add to Cart
          </button>
          <button type="button" class="btn btn-primary" data-buy-id="${escapeHtml(item.id)}" ${item.quantity <= 0 ? 'disabled' : ''} title="Instant Checkout">
            ${item.quantity <= 0 ? 'Out of Stock' : '⚡ Buy Now'}
          </button>
        </div>
      </div>
    </div>
  `;
  }).join("");
}

let currentDetailProduceId = null;
let currentDetailReviewsPage = 1;

function initProductDetailModalHandlers() {
  const modal = document.getElementById("productDetailModal");
  const closeBtn = document.getElementById("closeProductDetailModal");
  if (!modal) return;

  const closeModal = () => modal.classList.remove("active");
  if (closeBtn) closeBtn.onclick = closeModal;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };
}

async function openProductDetailModal(produceId) {
  const modal = document.getElementById("productDetailModal");
  const modalBody = document.getElementById("productDetailBody");
  const titleEl = document.getElementById("detailCropTitle");
  if (!modal || !modalBody) return;

  currentDetailProduceId = produceId;
  currentDetailReviewsPage = 1;
  modal.classList.add("active");
  modalBody.innerHTML = `
    <div style="text-align: center; padding: 40px; color: var(--text-muted);">
      <div class="loading-spinner"></div>
      <p style="margin-top: 10px;">Loading harvest details and verified reviews...</p>
    </div>
  `;

  let item = buyerProduceList.find(p => String(p.id) === String(produceId));
  if (!item) {
    const fetchResp = await window.agriMandiApi.produce.get(produceId);
    if (fetchResp.success && fetchResp.data) item = fetchResp.data;
  }

  if (!item) {
    modalBody.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3>Crop Listing Not Found</h3>
        <p>This harvest listing may have been sold out or removed.</p>
      </div>
    `;
    return;
  }

  if (titleEl) {
    titleEl.textContent = `${item.name} — Verified Reviews & Details`;
  }

  // Fetch initial reviews (page 1, limit 5)
  let revData = { reviews: [], average: 0, count: 0, hasMore: false };
  try {
    const revResp = await window.agriMandiApi.reviews.getForProduce(produceId, { page: 1, limit: 5 });
    if (revResp.success && revResp.data) revData = revResp.data;
  } catch (err) {
    console.warn("Could not load reviews for produce:", err);
  }

  // Check favorite statuses
  const isFav = buyerFavorites.produceIds && buyerFavorites.produceIds.has(String(item.id));
  const farmerId = item.farmerId || item.farmer_id;
  const isFarmerFav = farmerId && buyerFavorites.farmerIds && buyerFavorites.farmerIds.has(String(farmerId));

  modalBody.innerHTML = `
    <div class="product-detail-grid">
      <div class="product-detail-media">
        <img 
          src="${sanitizeImageUrl(item.image, item.category)}" 
          alt="${escapeHtml(item.name)}" 
          class="product-detail-img"
          onerror="this.src='${CATEGORY_IMAGES.Vegetables}'"
        />
      </div>
      <div class="product-detail-info">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
          <div>
            <h2 style="font-size: 1.4rem; margin: 0; color: var(--text-main);">${escapeHtml(item.name)}</h2>
            <div style="margin-top: 6px;">
              <button type="button" class="detail-fav-btn ${isFav ? 'active' : ''}" data-detail-fav-id="${escapeHtml(item.id)}" title="${isFav ? 'Remove from Saved' : 'Save to Favorites'}">
                ${isFav ? '❤️ Saved' : '🤍 Save Harvest'}
              </button>
            </div>
          </div>
          <span class="badge badge-green">${escapeHtml(item.category)}</span>
        </div>
        <div style="margin: 8px 0;">
          ${renderRatingBadge(revData.average || item.rating, revData.count || item.reviewCount)}
        </div>
        <div style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 12px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span>👨‍🌾 Grown by <strong>${escapeHtml(item.farmerName || item.farmer_name || 'Verified Grower')}</strong> • 📍 ${escapeHtml(item.location)}</span>
          ${farmerId ? `
            <button type="button" class="btn-farmer-fav-toggle ${isFarmerFav ? 'active' : ''}" data-farmer-fav-id="${escapeHtml(farmerId)}" style="padding: 2px 10px; font-size: 0.78rem;">
              ${isFarmerFav ? '❤️ Saved Farmer' : '🤍 Save Farmer'}
            </button>
          ` : ''}
        </div>
        <div style="display: flex; gap: 20px; align-items: baseline; margin-bottom: 16px;">
          <span style="font-size: 1.5rem; font-weight: 800; color: var(--primary);">
            ${formatCurrency(item.price)} <small style="font-size: 0.85rem; color: var(--text-muted);">/ ${escapeHtml(item.unit)}</small>
          </span>
          <span style="color: var(--text-muted); font-size: 0.9rem;">
            Stock: <strong>${item.quantity} ${escapeHtml(item.unit)}</strong>
          </span>
        </div>
        <div style="display: flex; gap: 10px;">
          <button type="button" class="btn btn-outline btn-sm" id="modalAddToCartBtn" ${item.quantity <= 0 ? 'disabled' : ''}>
            🛒 Add to Cart
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="modalBuyNowBtn" ${item.quantity <= 0 ? 'disabled' : ''}>
            ${item.quantity <= 0 ? 'Out of Stock' : '⚡ Buy Now'}
          </button>
        </div>
      </div>
    </div>

    <!-- Reviews Section -->
    <div class="reviews-section-container" style="margin-top: 24px; border-top: 1px solid var(--border-light); padding-top: 20px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="margin: 0; font-size: 1.15rem; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
          <span>💬</span> Verified Customer Reviews
        </h3>
        <div>
          ${renderRatingBadge(revData.average || item.rating, revData.count || item.reviewCount)}
        </div>
      </div>
      
      <div id="productReviewsList" class="reviews-list">
        ${renderReviewItemsHtml(revData.reviews)}
      </div>

      <div id="productReviewsLoadMoreWrapper" style="text-align: center; margin-top: 16px; ${revData.hasMore ? '' : 'display: none;'}">
        <button type="button" class="btn btn-outline btn-sm" id="btnLoadMoreReviews">
          Load more reviews
        </button>
      </div>
    </div>
  `;

  // Bind favorite buttons on modal
  const detailFavBtn = modalBody.querySelector("[data-detail-fav-id]");
  if (detailFavBtn) {
    detailFavBtn.onclick = () => {
      toggleProduceFavorite(item.id, detailFavBtn);
      const cardFav = document.querySelector(`.card-fav-btn[data-fav-crop-id="${item.id}"]`);
      if (cardFav) {
        const nowFav = buyerFavorites.produceIds.has(String(item.id));
        cardFav.classList.toggle("active", nowFav);
        cardFav.innerHTML = nowFav ? "❤️" : "🤍";
      }
    };
  }

  const farmerFavBtn = modalBody.querySelector("[data-farmer-fav-id]");
  if (farmerFavBtn && farmerId) {
    farmerFavBtn.onclick = () => {
      toggleFarmerFavorite(farmerId, farmerFavBtn);
    };
  }

  // Bind modal cart and instant buy actions
  const modalCartBtn = document.getElementById("modalAddToCartBtn");
  if (modalCartBtn) {
    modalCartBtn.onclick = () => {
      addToCart(item, 1);
    };
  }

  const modalBuyBtn = document.getElementById("modalBuyNowBtn");
  if (modalBuyBtn) {
    modalBuyBtn.onclick = () => {
      modal.classList.remove("active");
      openPurchaseModal(item.id);
    };
  }

  // Bind Load More pagination button
  const loadMoreBtn = document.getElementById("btnLoadMoreReviews");
  if (loadMoreBtn) {
    loadMoreBtn.onclick = async () => {
      loadMoreBtn.disabled = true;
      loadMoreBtn.textContent = "Loading...";
      currentDetailReviewsPage += 1;
      const nextResp = await window.agriMandiApi.reviews.getForProduce(produceId, {
        page: currentDetailReviewsPage,
        limit: 5
      });
      if (nextResp.success && nextResp.data) {
        const nextList = nextResp.data.reviews || [];
        const container = document.getElementById("productReviewsList");
        if (container) {
          container.insertAdjacentHTML("beforeend", renderReviewItemsHtml(nextList, false));
        }
        const wrapper = document.getElementById("productReviewsLoadMoreWrapper");
        if (wrapper) {
          wrapper.style.display = nextResp.data.hasMore ? "block" : "none";
        }
      }
      loadMoreBtn.disabled = false;
      loadMoreBtn.textContent = "Load more reviews";
    };
  }
}

function renderReviewItemsHtml(reviews, showEmptyState = true) {
  if (!reviews || reviews.length === 0) {
    if (!showEmptyState) return "";
    return `
      <div class="empty-state" style="padding: 24px; text-align: center;">
        <p style="color: var(--text-muted); margin: 0;">No reviews yet.</p>
      </div>
    `;
  }

  return reviews.map(rev => {
    const firstName = rev.buyerName ? escapeHtml(rev.buyerName.split(" ")[0]) : "Verified Buyer";
    const stars = "★".repeat(Math.max(1, Math.min(5, rev.rating))) + "☆".repeat(Math.max(0, 5 - rev.rating));
    const commentHtml = rev.comment
      ? `<p class="review-comment-text">${escapeHtml(rev.comment)}</p>`
      : `<p class="review-comment-text" style="color: var(--text-muted); font-style: italic;">No written comment.</p>`;

    return `
      <div class="review-item">
        <div class="review-header">
          <div class="review-author">
            <span class="review-avatar">👤</span>
            <strong>${firstName}</strong>
          </div>
          <span class="review-date">${formatDateTime(rev.createdAt)}</span>
        </div>
        <div class="review-stars" aria-label="${rev.rating} out of 5 stars">${stars}</div>
        ${commentHtml}
      </div>
    `;
  }).join("");
}

function renderPaginationControls() {
  const container = document.getElementById("paginationControls");
  if (!container) return;

  const totalPages = Math.ceil(buyerPagination.total / buyerPagination.limit) || 1;
  if (totalPages <= 1) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <button class="btn btn-outline btn-sm" id="prevPageBtn" ${buyerPagination.page <= 1 ? "disabled" : ""}>
      ← Previous
    </button>
    <span style="font-weight: 600; color: var(--text-muted); font-size: 0.9rem;">
      Page ${buyerPagination.page} of ${totalPages}
    </span>
    <button class="btn btn-outline btn-sm" id="nextPageBtn" ${buyerPagination.page >= totalPages ? "disabled" : ""}>
      Next →
    </button>
  `;

  const prevBtn = document.getElementById("prevPageBtn");
  const nextBtn = document.getElementById("nextPageBtn");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => loadMarketplaceListings(buyerPagination.page - 1));
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => loadMarketplaceListings(buyerPagination.page + 1));
  }
}

// Purchase Order Modal Implementation
function initPurchaseModal() {
  const modal = document.getElementById("purchaseModal");
  const form = document.getElementById("purchaseOrderForm");
  const closeBtn = document.getElementById("closePurchaseModal");
  const cancelBtn = document.getElementById("cancelPurchaseModal");
  const qtyInput = document.getElementById("orderQuantity");

  if (!modal || !form) return;

  const closeModal = () => modal.classList.remove("active");
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  // Dynamic order total update on quantity input
  if (qtyInput) {
    qtyInput.addEventListener("input", () => {
      updateModalComputedTotal();
    });
  }

  // Payment method radio styling & submit button text
  const modalPmGroup = document.getElementById("modalPaymentMethodGroup");
  const updateModalSubmitLabel = () => {
    const selected = form.querySelector('input[name="modalPaymentMethod"]:checked');
    const pm = selected ? selected.value : "online";
    const submitBtn = document.getElementById("confirmOrderSubmitBtn");
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.textContent = pm === "online" ? "💳 Proceed to Pay" : "✓ Place COD Order";
    }
    if (modalPmGroup) {
      modalPmGroup.querySelectorAll(".payment-method-option").forEach(lbl => {
        const inp = lbl.querySelector("input[type='radio']");
        lbl.classList.toggle("active", Boolean(inp && inp.checked));
      });
    }
  };
  if (modalPmGroup) {
    modalPmGroup.addEventListener("change", updateModalSubmitLabel);
    updateModalSubmitLabel();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activePurchaseProduce) return;

    const qty = parseFloat(document.getElementById("orderQuantity").value);
    const address = document.getElementById("orderDeliveryAddress").value.trim();
    const selectedPmEl = form.querySelector('input[name="modalPaymentMethod"]:checked');
    const paymentMethod = selectedPmEl ? selectedPmEl.value : "online";
    const submitBtn = document.getElementById("confirmOrderSubmitBtn");
    const qtyErr = document.getElementById("quantityError");
    const addrErr = document.getElementById("addressError");

    let isValid = true;

    if (!qty || qty <= 0) {
      if (qtyErr) {
        qtyErr.textContent = "Quantity must be greater than zero.";
        qtyErr.style.display = "block";
      }
      isValid = false;
    } else if (qty > activePurchaseProduce.quantity) {
      if (qtyErr) {
        qtyErr.textContent = `Requested quantity exceeds available stock (${activePurchaseProduce.quantity} ${activePurchaseProduce.unit}).`;
        qtyErr.style.display = "block";
      }
      isValid = false;
    } else {
      if (qtyErr) qtyErr.style.display = "none";
    }

    if (!address || address.length < 5) {
      if (addrErr) {
        addrErr.textContent = "Please provide complete delivery street address and city.";
        addrErr.style.display = "block";
      }
      isValid = false;
    } else {
      if (addrErr) addrErr.style.display = "none";
    }

    if (!isValid) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating Order...";
    }

    const payload = {
      produceId: activePurchaseProduce.id,
      quantity: qty,
      deliveryAddress: address,
      paymentMethod
    };

    const resp = await window.agriMandiApi.orders.create(payload);

    if (submitBtn) {
      submitBtn.disabled = false;
      updateModalSubmitLabel();
    }

    if (resp.success && resp.data) {
      closeModal();
      const orderId = resp.data.orderId || resp.data.id;
      if (paymentMethod === "online") {
        await initiateRazorpayPaymentFlow([orderId], {
          onSuccess: () => {
            window.location.href = `order-success.html?orderId=${encodeURIComponent(orderId)}`;
          },
          onFailure: () => {
            setTimeout(() => {
              window.location.href = `order-detail.html?orderId=${encodeURIComponent(orderId)}`;
            }, 900);
          }
        });
      } else {
        showToast("Order placed successfully! Redirecting...");
        setTimeout(() => {
          window.location.href = `order-success.html?orderId=${encodeURIComponent(orderId)}`;
        }, 700);
      }
    }
  });
}

function openPurchaseModal(produceId) {
  const modal = document.getElementById("purchaseModal");
  if (!modal) return;

  const item = buyerProduceList.find(p => p.id === produceId);
  if (!item) return;

  activePurchaseProduce = item;

  document.getElementById("orderProduceId").value = item.id;
  document.getElementById("orderCropName").textContent = item.name;
  document.getElementById("orderFarmerName").textContent = item.farmerName || "Verified Grower";
  document.getElementById("orderAvailableStock").textContent = `${item.quantity} ${item.unit}`;
  document.getElementById("orderRateDisplay").textContent = `${formatCurrency(item.price)} / ${item.unit}`;
  document.getElementById("orderUnitLabel").textContent = item.unit;

  const qtyInput = document.getElementById("orderQuantity");
  qtyInput.value = "1";
  qtyInput.max = item.quantity;

  updateModalComputedTotal();
  modal.classList.add("active");
}

function updateModalComputedTotal() {
  if (!activePurchaseProduce) return;
  const qty = parseFloat(document.getElementById("orderQuantity").value) || 0;
  const total = qty * Number(activePurchaseProduce.price);
  const totalDisplay = document.getElementById("orderEstimatedTotal");
  if (totalDisplay) {
    totalDisplay.textContent = formatCurrency(total);
  }
}

// ==============================================================================
// 4.5. CART PAGE IMPLEMENTATION (cart.html)
// ==============================================================================

function renderCartPage() {
  const container = document.getElementById("cartContainer");
  if (!container) return;

  const cart = getCart();
  if (cart.length === 0) {
    container.innerHTML = `
      <div class="empty-cart-state">
        <div class="empty-cart-icon">🛒</div>
        <h3>Your Produce Cart is Empty</h3>
        <p>You haven't added any harvest crops yet. Discover fresh fruits, vegetables, and grains direct from local growers!</p>
        <a href="buyer-dashboard.html" class="btn btn-primary">
          🌾 Explore Farm Marketplace
        </a>
      </div>
    `;
    return;
  }

  const grandTotal = cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
  const totalItemCount = cart.reduce((sum, item) => sum + Number(item.quantity), 0);

  container.innerHTML = `
    <div class="cart-layout">
      <!-- Left: Cart Items -->
      <div class="cart-items-card">
        <div class="cart-header-row">
          <span style="font-weight: 700; color: var(--text-main);">Selected Produce (${cart.length} item${cart.length > 1 ? 's' : ''})</span>
          <button type="button" class="btn btn-outline btn-sm" id="clearEntireCartBtn" style="color: var(--danger); border-color: #fecaca;">
            🗑️ Clear Cart
          </button>
        </div>
        <div class="cart-items-body" id="cartItemsList">
          ${cart.map(item => `
            <div class="cart-item-row" data-item-id="${escapeHtml(item.id)}">
              <img 
                src="${sanitizeImageUrl(item.image, item.category)}" 
                alt="${escapeHtml(item.name)}" 
                class="cart-item-thumb" 
                onerror="this.src='${CATEGORY_IMAGES.Vegetables}'" 
              />
              <div class="cart-item-details">
                <h4>${escapeHtml(item.name)}</h4>
                <div class="cart-item-farmer">
                  👨‍🌾 Seller: <strong>${escapeHtml(item.farmerName || 'Verified Grower')}</strong> • 📍 ${escapeHtml(item.location || 'India')}
                </div>
                <div class="cart-item-price">
                  ${formatCurrency(item.price)} <small style="color: var(--text-muted); font-weight: normal;">/ ${escapeHtml(item.unit || 'Kg')}</small>
                </div>
              </div>
              <div class="cart-item-actions">
                <div class="qty-control">
                  <button type="button" class="qty-btn" data-qty-action="dec" data-id="${escapeHtml(item.id)}" aria-label="Decrease quantity">−</button>
                  <span class="qty-val">${item.quantity}</span>
                  <button type="button" class="qty-btn" data-qty-action="inc" data-id="${escapeHtml(item.id)}" aria-label="Increase quantity" ${item.quantity >= (item.maxQuantity || 9999) ? 'disabled' : ''}>+</button>
                </div>
                <div class="cart-line-total">
                  ${formatCurrency(item.price * item.quantity)}
                </div>
                <button type="button" class="cart-item-remove-btn" data-remove-id="${escapeHtml(item.id)}">
                  ✕ Remove
                </button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- Right: Order Summary & Checkout -->
      <div class="cart-summary-card">
        <h3 class="cart-summary-title">Order Summary</h3>
        <div class="summary-line">
          <span>Items in Cart:</span>
          <strong>${cart.length} unique (${totalItemCount} units)</strong>
        </div>
        <div class="summary-line">
          <span>Direct Farm Delivery:</span>
          <span style="color: var(--primary); font-weight: 700;">FREE</span>
        </div>
        <div class="summary-line total-line">
          <span>Grand Total:</span>
          <strong>${formatCurrency(grandTotal)}</strong>
        </div>

        <form id="cartCheckoutForm">
          <div class="form-group" style="margin-bottom: 16px;">
            <label for="cartDeliveryAddress" class="form-label">Delivery Street Address & City *</label>
            <textarea 
              id="cartDeliveryAddress" 
              class="form-control" 
              rows="3" 
              placeholder="e.g. 142 Green Garden Road, Near Shiv Temple, Pune, MH 411038" 
              required
            ></textarea>
            <div id="cartAddressError" class="error-message" style="display: none;">Please provide your delivery address (at least 5 characters).</div>
          </div>

          <div class="form-group" style="margin-bottom: 20px;">
            <label class="form-label">Payment Method *</label>
            <div class="payment-method-group" id="cartPaymentMethodGroup">
              <label class="payment-method-option active">
                <input type="radio" name="cartPaymentMethod" value="online" checked />
                <div class="payment-method-info">
                  <strong>💳 Online Payment (Razorpay)</strong>
                  <small>UPI, Debit/Credit Cards, Netbanking</small>
                </div>
              </label>
              <label class="payment-method-option">
                <input type="radio" name="cartPaymentMethod" value="cod" />
                <div class="payment-method-info">
                  <strong>💵 Cash on Delivery (COD)</strong>
                  <small>Pay when fresh harvest is delivered</small>
                </div>
              </label>
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="placeCartOrderBtn" style="padding: 14px; font-size: 1.05rem;">
            💳 Proceed to Pay (${formatCurrency(grandTotal)})
          </button>
        </form>

        <p style="margin-top: 14px; text-align: center; font-size: 0.8rem; color: var(--text-light);">
          🔒 Guaranteed direct payout to farmer upon confirmed delivery.
        </p>
      </div>
    </div>
  `;
}

function initCartPage() {
  const container = document.getElementById("cartContainer");
  if (!container) return;

  renderCartPage();

  container.addEventListener("click", async (e) => {
    // Quantity change
    const qtyBtn = e.target.closest("[data-qty-action]");
    if (qtyBtn) {
      const action = qtyBtn.getAttribute("data-qty-action");
      const id = qtyBtn.getAttribute("data-id");
      const cart = getCart();
      const item = cart.find(i => String(i.id) === String(id));
      if (item) {
        if (action === "dec") {
          if (item.quantity <= 1) {
            removeFromCart(id);
          } else {
            updateCartQuantity(id, item.quantity - 1);
          }
        } else if (action === "inc") {
          updateCartQuantity(id, item.quantity + 1);
        }
      }
      return;
    }

    // Remove single item
    const removeBtn = e.target.closest("[data-remove-id]");
    if (removeBtn) {
      const id = removeBtn.getAttribute("data-remove-id");
      removeFromCart(id);
      return;
    }

    // Clear entire cart
    const clearBtn = e.target.closest("#clearEntireCartBtn");
    if (clearBtn) {
      if (confirm("Are you sure you want to remove all items from your cart?")) {
        clearCart();
        renderCartPage();
        showToast("Cart cleared.");
      }
      return;
    }
  });

  // Handle Payment Method radio toggle on Cart page
  container.addEventListener("change", (e) => {
    if (e.target && e.target.name === "cartPaymentMethod") {
      const group = document.getElementById("cartPaymentMethodGroup");
      if (group) {
        group.querySelectorAll(".payment-method-option").forEach(lbl => {
          const inp = lbl.querySelector("input[type='radio']");
          lbl.classList.toggle("active", Boolean(inp && inp.checked));
        });
      }
      const btn = document.getElementById("placeCartOrderBtn");
      const cart = getCart();
      const total = cart.reduce((s, i) => s + (i.price * i.quantity), 0);
      if (btn && !btn.disabled) {
        btn.textContent = e.target.value === "online"
          ? `💳 Proceed to Pay (${formatCurrency(total)})`
          : `🛒 Place COD Order (${formatCurrency(total)})`;
      }
    }
  });

  // Handle Cart Checkout Form submission
  container.addEventListener("submit", async (e) => {
    if (e.target && e.target.id === "cartCheckoutForm") {
      e.preventDefault();
      const cart = getCart();
      if (cart.length === 0) {
        showToast("Your cart is empty.", "error");
        return;
      }

      const addressInput = document.getElementById("cartDeliveryAddress");
      const addressError = document.getElementById("cartAddressError");
      const address = addressInput ? addressInput.value.trim() : "";

      if (!address || address.length < 5) {
        if (addressError) {
          addressError.textContent = "Please enter complete street address and city (min 5 chars).";
          addressError.style.display = "block";
        }
        if (addressInput) addressInput.classList.add("is-invalid");
        return;
      }
      if (addressError) addressError.style.display = "none";
      if (addressInput) addressInput.classList.remove("is-invalid");

      const selectedPm = e.target.querySelector('input[name="cartPaymentMethod"]:checked');
      const paymentMethod = selectedPm ? selectedPm.value : "online";
      const totalAmount = cart.reduce((s, i) => s + (i.price * i.quantity), 0);

      const submitBtn = document.getElementById("placeCartOrderBtn");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Placing Orders with Farmers...";
      }

      const payload = {
        deliveryAddress: address,
        paymentMethod,
        items: cart.map(i => ({
          produceId: i.id,
          quantity: i.quantity
        }))
      };

      const resp = await window.agriMandiApi.orders.checkout(payload);

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = paymentMethod === "online"
          ? `💳 Proceed to Pay (${formatCurrency(totalAmount)})`
          : `🛒 Place COD Order (${formatCurrency(totalAmount)})`;
      }

      if (resp.success && resp.data) {
        const createdOrders = Array.isArray(resp.data)
          ? resp.data
          : (resp.data.orders || [resp.data]);
        const orderIds = resp.orderIds || createdOrders.map(o => o.orderId || o.id).filter(Boolean);
        const firstOrderId = orderIds[0] || "";
        clearCart();

        if (paymentMethod === "online" && orderIds.length > 0) {
          await initiateRazorpayPaymentFlow(orderIds, {
            onSuccess: () => {
              const qs = `orderId=${encodeURIComponent(firstOrderId)}&orderIds=${encodeURIComponent(orderIds.join(","))}`;
              window.location.href = `order-success.html?${qs}`;
            },
            onFailure: () => {
              setTimeout(() => {
                window.location.href = firstOrderId
                  ? `order-detail.html?orderId=${encodeURIComponent(firstOrderId)}`
                  : "orders.html";
              }, 900);
            }
          });
        } else {
          showToast("Order placed successfully! Redirecting...");
          const qs = `orderId=${encodeURIComponent(firstOrderId)}&orderIds=${encodeURIComponent(orderIds.join(","))}`;
          setTimeout(() => {
            window.location.href = `order-success.html?${qs}`;
          }, 600);
        }
      } else {
        showToast(resp.error || "Failed to place orders. Please try again.", "error");
      }
    }
  });
}

// ==============================================================================
// 4.6. MY ORDERS PAGE IMPLEMENTATION (orders.html)
// ==============================================================================

let buyerOrdersCache = [];
let currentOrdersTab = "all";

async function initOrdersPage() {
  const container = document.getElementById("ordersListContainer");
  if (!container) return;

  // Filter tabs setup
  const tabBtns = document.querySelectorAll(".order-tab-btn");
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      tabBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentOrdersTab = btn.getAttribute("data-tab") || "all";
      renderBuyerOrdersList();
    });
  });

  // Card click & Pay Now button delegation
  container.addEventListener("click", async (e) => {
    const payBtn = e.target.closest("[data-retry-pay-id]");
    if (payBtn) {
      e.stopPropagation();
      const oid = payBtn.getAttribute("data-retry-pay-id");
      if (!oid) return;
      payBtn.disabled = true;
      await initiateRazorpayPaymentFlow([oid], {
        onSuccess: async () => {
          await loadBuyerOrders();
        },
        onFailure: async () => {
          await loadBuyerOrders();
        }
      });
      return;
    }

    const card = e.target.closest("[data-order-card-id]");
    if (card && !e.target.closest("a, button")) {
      const orderId = card.getAttribute("data-order-card-id");
      if (orderId) {
        window.location.href = `order-detail.html?orderId=${encodeURIComponent(orderId)}`;
      }
    }
  });

  // Load orders from API
  await loadBuyerOrders();
}

async function loadBuyerOrders() {
  const container = document.getElementById("ordersListContainer");
  if (!container) return;

  container.innerHTML = `
    <div style="text-align: center; padding: 48px 0; color: var(--text-muted);">
      <div class="loading-spinner"></div>
      <p style="margin-top: 10px;">Loading your purchase orders...</p>
    </div>
  `;

  const resp = await window.agriMandiApi.orders.list();

  if (!resp.success) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3>Failed to load orders</h3>
        <p>${escapeHtml(resp.error)}</p>
        <button class="btn btn-outline btn-sm" onclick="loadBuyerOrders()">↺ Try Again</button>
      </div>
    `;
    return;
  }

  buyerOrdersCache = resp.data || [];

  // Sort newest first
  buyerOrdersCache.sort((a, b) => {
    const da = new Date(a.orderDate || a.createdAt || 0);
    const db = new Date(b.orderDate || b.createdAt || 0);
    return db - da;
  });

  // Update tab counts
  const countAll = buyerOrdersCache.length;
  const countActive = buyerOrdersCache.filter(o => ["Pending", "Confirmed", "Dispatched"].includes(o.status)).length;
  const countDelivered = buyerOrdersCache.filter(o => o.status === "Delivered").length;
  const countCancelled = buyerOrdersCache.filter(o => ["Cancelled", "Rejected"].includes(o.status)).length;

  const countAllEl = document.getElementById("countAll");
  const countActiveEl = document.getElementById("countActive");
  const countDeliveredEl = document.getElementById("countDelivered");
  const countCancelledEl = document.getElementById("countCancelled");

  if (countAllEl) countAllEl.textContent = countAll;
  if (countActiveEl) countActiveEl.textContent = countActive;
  if (countDeliveredEl) countDeliveredEl.textContent = countDelivered;
  if (countCancelledEl) countCancelledEl.textContent = countCancelled;

  renderBuyerOrdersList();
}

function renderBuyerOrdersList() {
  const container = document.getElementById("ordersListContainer");
  if (!container) return;

  let filtered = buyerOrdersCache;
  if (currentOrdersTab === "active") {
    filtered = buyerOrdersCache.filter(o => ["Pending", "Confirmed", "Dispatched"].includes(o.status));
  } else if (currentOrdersTab === "delivered") {
    filtered = buyerOrdersCache.filter(o => o.status === "Delivered");
  } else if (currentOrdersTab === "cancelled") {
    filtered = buyerOrdersCache.filter(o => ["Cancelled", "Rejected"].includes(o.status));
  }

  if (filtered.length === 0) {
    let emptyMsg = "You don't have any orders in this category yet.";
    if (buyerOrdersCache.length === 0) {
      emptyMsg = "You haven't placed any orders yet. Discover seasonal farm-fresh crops in the marketplace!";
    }
    container.innerHTML = `
      <div class="empty-state" style="padding: 50px 20px;">
        <div class="empty-icon">📋</div>
        <h3>No Orders Found</h3>
        <p>${emptyMsg}</p>
        <a href="buyer-dashboard.html" class="btn btn-primary btn-sm">
          🌾 Browse Marketplace
        </a>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(order => `
    <div class="cart-items-card" data-order-card-id="${escapeHtml(order.orderId)}" style="margin-bottom: 20px; cursor: pointer; transition: transform 0.15s ease, box-shadow 0.15s ease;">
      <div class="cart-header-row" style="flex-wrap: wrap; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <strong style="color: var(--text-main); font-size: 1.05rem;">
            Order #${escapeHtml(order.orderCode || (order.orderId ? order.orderId.substring(0, 8).toUpperCase() : 'AGRI'))}
          </strong>
          ${getStatusBadge(order.status)}
          ${getPaymentBadge(order)}
        </div>
        <div style="color: var(--text-muted); font-size: 0.85rem;">
          📅 Ordered: <strong>${formatDateTime(order.orderDate || order.createdAt)}</strong>
        </div>
      </div>
      <div style="padding: 20px; display: grid; grid-template-columns: 80px 1fr auto; gap: 20px; align-items: center;">
        <img 
          src="${sanitizeImageUrl(order.produceImage, 'Vegetables')}" 
          alt="${escapeHtml(order.produceName)}" 
          style="width: 80px; height: 80px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--border-light);"
          onerror="this.src='${CATEGORY_IMAGES.Vegetables}'"
        />
        <div>
          <h4 style="margin-bottom: 4px; font-size: 1.1rem; color: var(--text-main);">
            ${escapeHtml(order.produceName)}
          </h4>
          <div style="font-size: 0.88rem; color: var(--text-muted); margin-bottom: 4px;">
            👨‍🌾 Seller: <strong>${escapeHtml(order.farmerName || 'Verified Grower')}</strong> (📍 ${escapeHtml(order.farmerLocation || 'India')})
          </div>
          <div style="font-size: 0.88rem; color: var(--text-muted);">
            Quantity: <strong>${order.quantity} ${escapeHtml(order.unit || 'Kg')}</strong> • Delivery to: <em>${escapeHtml(order.deliveryAddress)}</em>
          </div>
          ${order.status === "Rejected" && order.rejectionReason ? `
            <div style="margin-top: 6px; font-size: 0.82rem; color: var(--danger);">
              Reason: "${escapeHtml(order.rejectionReason)}"
            </div>
          ` : ''}
        </div>
        <div style="text-align: right; min-width: 140px;">
          <div style="font-size: 1.3rem; font-weight: 800; color: var(--primary); margin-bottom: 12px;">
            ${formatCurrency(order.totalPrice)}
          </div>
          <div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-end;">
            ${(order.status === "Pending" && order.paymentMethod === "online" && order.paymentStatus !== "paid") ? `
              <button type="button" class="btn btn-primary btn-sm" data-retry-pay-id="${escapeHtml(order.orderId)}">
                💳 Pay Now
              </button>
            ` : ''}
            <a href="order-detail.html?orderId=${encodeURIComponent(order.orderId)}" class="btn btn-outline btn-sm">
              Track Order & Details →
            </a>
          </div>
        </div>
      </div>
    </div>
  `).join("");
}

// ==============================================================================
// 4.7. ORDER DETAIL & STATUS TRACKER IMPLEMENTATION (order-detail.html)
// ==============================================================================

async function initOrderDetailPage() {
  const container = document.getElementById("orderDetailContainer");
  if (!container) return;

  const urlParams = new URLSearchParams(window.location.search);
  const orderId = urlParams.get("orderId");

  if (!orderId) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3>No Order Specified</h3>
        <p>Please select an order from your orders list to view its real-time tracking.</p>
        <a href="orders.html" class="btn btn-primary btn-sm">View My Orders</a>
      </div>
    `;
    return;
  }

  await loadOrderDetail(orderId);
}

async function loadOrderDetail(orderId) {
  const container = document.getElementById("orderDetailContainer");
  if (!container) return;

  container.innerHTML = `
    <div style="text-align: center; padding: 48px 0; color: var(--text-muted);">
      <div class="loading-spinner"></div>
      <p style="margin-top: 10px;">Retrieving order status and timeline...</p>
    </div>
  `;

  const resp = await window.agriMandiApi.orders.get(orderId);

  if (!resp.success || !resp.data) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3>Failed to load order</h3>
        <p>${escapeHtml(resp.error || "Order not found.")}</p>
        <a href="orders.html" class="btn btn-outline btn-sm">← Back to My Orders</a>
      </div>
    `;
    return;
  }

  const order = resp.data;
  const status = order.status || "Pending";

  let step1Class = "completed";
  let step2Class = "";
  let step3Class = "";
  let step4Class = "";
  let fillWidth = 0;
  let nextStepText = "";

  const timePlaced = formatDateTime(order.orderDate || order.createdAt);
  let timeConfirmed = order.confirmedAt ? formatDateTime(order.confirmedAt) : "";
  let timeDispatched = order.dispatchedAt ? formatDateTime(order.dispatchedAt) : "";
  let timeDelivered = order.deliveredAt ? formatDateTime(order.deliveredAt) : "";

  if (status === "Pending") {
    step2Class = "active";
    fillWidth = 15;
    nextStepText = "Waiting for the farmer to confirm your order and inspect fresh crop stock.";
  } else if (status === "Confirmed") {
    step2Class = "completed";
    step3Class = "active";
    fillWidth = 50;
    nextStepText = "Farmer has accepted! Produce is being harvested, weighed, and packaged for dispatch.";
  } else if (status === "Dispatched") {
    step2Class = "completed";
    step3Class = "completed";
    step4Class = "active";
    fillWidth = 85;
    nextStepText = "Produce has been dispatched by the farmer and is en route to your delivery address.";
  } else if (status === "Delivered") {
    step2Class = "completed";
    step3Class = "completed";
    step4Class = "completed";
    fillWidth = 100;
    nextStepText = "Order delivered! Thank you for supporting local growers directly.";
  } else if (status === "Cancelled") {
    fillWidth = 0;
    nextStepText = `Order cancelled on ${formatDateTime(order.cancelledAt || order.updatedAt)}. The reserved stock was returned to the farmer.`;
  } else if (status === "Rejected") {
    fillWidth = 0;
    nextStepText = `Order was rejected by the farmer on ${formatDateTime(order.rejectedAt || order.updatedAt)}. Reason: "${escapeHtml(order.rejectionReason || 'Stock unavailable')}".`;
  }

  const isTerminalCancelledOrRejected = ["Cancelled", "Rejected"].includes(status);

  container.innerHTML = `
    <!-- Order Header Info Card -->
    <div class="cart-items-card" style="margin-bottom: 24px;">
      <div class="cart-header-row" style="flex-wrap: wrap; gap: 12px;">
        <div>
          <div style="font-size: 1.2rem; font-weight: 800; color: var(--text-main);">
            Order #${escapeHtml(order.orderCode || order.orderId.substring(0, 8).toUpperCase())}
          </div>
          <small style="color: var(--text-muted);">Placed on: ${timePlaced}</small>
        </div>
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          ${getStatusBadge(status)}
          ${getPaymentBadge(order)}
        </div>
      </div>
    </div>

    <!-- Step-by-Step Order Status Tracker Card -->
    <div class="order-tracker-card">
      <h3 style="margin-bottom: 24px; font-size: 1.15rem; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
        <span>📍</span> Live Delivery Tracker
      </h3>

      ${!isTerminalCancelledOrRejected ? `
        <div class="tracker-progress-bar">
          <div class="tracker-line-track">
            <div class="tracker-line-fill" style="width: ${fillWidth}%;"></div>
          </div>

          <!-- Step 1: Placed -->
          <div class="tracker-node ${step1Class}">
            <div class="tracker-node-circle">${step1Class === "completed" ? "✓" : "1"}</div>
            <div class="tracker-node-label">Placed</div>
            <div class="tracker-node-time">${timePlaced}</div>
          </div>

          <!-- Step 2: Confirmed -->
          <div class="tracker-node ${step2Class}">
            <div class="tracker-node-circle">${step2Class === "completed" ? "✓" : "2"}</div>
            <div class="tracker-node-label">Confirmed</div>
            <div class="tracker-node-time">${timeConfirmed || (status === 'Pending' ? 'In review' : '')}</div>
          </div>

          <!-- Step 3: Dispatched -->
          <div class="tracker-node ${step3Class}">
            <div class="tracker-node-circle">${step3Class === "completed" ? "✓" : "3"}</div>
            <div class="tracker-node-label">Dispatched</div>
            <div class="tracker-node-time">${timeDispatched || (status === 'Confirmed' ? 'Preparing' : '')}</div>
          </div>

          <!-- Step 4: Delivered -->
          <div class="tracker-node ${step4Class}">
            <div class="tracker-node-circle">${step4Class === "completed" ? "✓" : "4"}</div>
            <div class="tracker-node-label">Delivered</div>
            <div class="tracker-node-time">${timeDelivered || (status === 'Dispatched' ? 'On the way' : '')}</div>
          </div>
        </div>
      ` : ''}

      <!-- Next Step Explanation Banner -->
      <div class="tracker-next-step-box" style="${status === 'Cancelled' ? 'background: #fee2e2; border-left-color: var(--danger); color: #991b1b;' : status === 'Rejected' ? 'background: #ffedd5; border-left-color: #c2410c; color: #9a3412;' : ''}">
        <span style="font-size: 1.25rem;">${status === 'Cancelled' ? '❌' : status === 'Rejected' ? '⚠️' : '💡'}</span>
        <div>
          <strong>${status === 'Cancelled' ? 'Order Cancelled' : status === 'Rejected' ? 'Order Rejected by Farmer' : 'Current Status:'}</strong>
          <div>${nextStepText}</div>
        </div>
      </div>

      <!-- Buyer Interactive Actions (Complete Payment / Cancel while Pending / Mark Delivered once Dispatched) -->
      ${status === "Pending" ? `
        <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--border-color); display: flex; justify-content: flex-end; align-items: center; gap: 12px; flex-wrap: wrap;">
          ${(order.paymentMethod === "online" && order.paymentStatus !== "paid") ? `
            <span style="font-size: 0.85rem; color: var(--text-muted); margin-right: auto;">
              ⚠️ Payment is ${order.paymentStatus === 'failed' ? 'incomplete/failed' : 'pending'}. Complete payment so the farmer can accept your order.
            </span>
            <button type="button" class="btn btn-primary btn-sm" id="btnRetryOrderPayment">
              💳 Complete Payment (${formatCurrency(order.totalPrice)})
            </button>
          ` : `
            <span style="font-size: 0.85rem; color: var(--text-muted);">Changed your mind? You can cancel before farmer confirms.</span>
          `}
          <button type="button" class="btn btn-danger btn-sm" id="btnCancelPendingOrder">
            ✕ Cancel Order
          </button>
        </div>
      ` : ''}

      ${status === "Dispatched" ? `
        <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--border-color); display: flex; justify-content: flex-end; align-items: center; gap: 14px;">
          <span style="font-size: 0.85rem; color: var(--text-muted);">Have you received the produce? Confirm receipt here:</span>
          <button type="button" class="btn btn-primary btn-sm" id="btnReceivedDispatchedOrder">
            ✅ I Received This Order
          </button>
        </div>
      ` : ''}
    </div>

    <!-- Order Items & Full Details Breakdown -->
    <div class="cart-items-card">
      <div class="cart-header-row">
        <h4 style="margin: 0; font-size: 1rem; color: var(--text-main);">Purchased Produce Details</h4>
        <span style="font-weight: 700; color: var(--primary);">Total: ${formatCurrency(order.totalPrice)}</span>
      </div>
      <div style="padding: 24px;">
        <div style="display: grid; grid-template-columns: 90px 1fr auto; gap: 20px; align-items: center; padding-bottom: 20px; border-bottom: 1px solid var(--border-light);">
          <img 
            src="${sanitizeImageUrl(order.produceImage, 'Vegetables')}" 
            alt="${escapeHtml(order.produceName)}" 
            style="width: 90px; height: 90px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--border-light);"
            onerror="this.src='${CATEGORY_IMAGES.Vegetables}'"
          />
          <div>
            <h3 style="font-size: 1.15rem; margin-bottom: 6px; color: var(--text-main);">${escapeHtml(order.produceName)}</h3>
            <div style="font-size: 0.9rem; color: var(--text-muted); margin-bottom: 4px;">
              👨‍🌾 Seller: <strong>${escapeHtml(order.farmerName || 'Verified Grower')}</strong>
              (📍 ${escapeHtml(order.farmerLocation || 'India')})
            </div>
            <div style="font-size: 0.9rem; color: var(--text-muted);">
              Quantity: <strong>${order.quantity} ${escapeHtml(order.unit || 'Kg')}</strong> @ ${formatCurrency(order.unitPrice)} / ${escapeHtml(order.unit || 'Kg')}
            </div>
          </div>
          <div style="text-align: right; font-size: 1.35rem; font-weight: 800; color: var(--primary);">
            ${formatCurrency(order.totalPrice)}
          </div>
        </div>

        <div style="margin-top: 20px; display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
          <div style="padding: 14px; background: var(--surface-alt); border-radius: var(--radius-sm); border: 1px solid var(--border-light);">
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 4px; font-weight: 700; text-transform: uppercase;">Delivery Address</div>
            <div style="color: var(--text-main); font-size: 0.95rem; font-weight: 600;">
              📍 ${escapeHtml(order.deliveryAddress)}
            </div>
          </div>

          <div style="padding: 14px; background: var(--surface-alt); border-radius: var(--radius-sm); border: 1px solid var(--border-light);">
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 6px; font-weight: 700; text-transform: uppercase;">Payment & Payout</div>
            <div style="color: var(--text-main); font-size: 0.95rem; font-weight: 600; margin-bottom: 6px;">
              💳 ${escapeHtml(getPaymentMethodLabel(order))} (${formatCurrency(order.totalPrice)})
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              ${getPaymentBadge(order)}
              ${order.razorpayPaymentId ? `<small style="color: var(--text-muted);">Txn: <code>${escapeHtml(order.razorpayPaymentId)}</code></small>` : ''}
            </div>
            ${order.paidAt ? `<div style="margin-top: 4px; font-size: 0.78rem; color: var(--text-muted);">Paid on ${formatDateTime(order.paidAt)}</div>` : ''}
          </div>
        </div>
      </div>
    </div>

    <!-- Review Section for Delivered Orders -->
    <div id="orderReviewContainer"></div>
  `;

  // Handle Review Section if order is Delivered
  if (status === "Delivered") {
    const reviewContainer = document.getElementById("orderReviewContainer");
    if (reviewContainer) {
      try {
        const revResp = await window.agriMandiApi.reviews.getForOrder(order.orderId);
        if (revResp.success && revResp.data) {
          const rev = revResp.data;
          const stars = "★".repeat(Math.max(1, Math.min(5, rev.rating))) + "☆".repeat(Math.max(0, 5 - rev.rating));
          reviewContainer.innerHTML = `
            <div class="cart-items-card" style="margin-top: 24px;">
              <div class="cart-header-row" style="flex-wrap: wrap; gap: 10px;">
                <h4 style="margin: 0; font-size: 1.05rem; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
                  <span>⭐</span> Your Order Review
                </h4>
                <span class="rating-badge">★ ${rev.rating}.0 / 5</span>
              </div>
              <div style="padding: 20px 24px;">
                <div style="color: var(--accent); font-size: 1.15rem; margin-bottom: 8px;">${stars}</div>
                <p style="color: var(--text-main); margin: 0 0 10px 0; font-size: 0.95rem;">
                  ${escapeHtml(rev.comment || 'No written feedback.')}
                </p>
                <small style="color: var(--text-muted);">Submitted on ${formatDateTime(rev.createdAt)}</small>
              </div>
            </div>
          `;
        } else {
          reviewContainer.innerHTML = `
            <div class="cart-items-card" style="margin-top: 24px;">
              <div class="cart-header-row" style="flex-wrap: wrap; gap: 12px; align-items: center;">
                <div>
                  <h4 style="margin: 0; font-size: 1.05rem; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
                    <span>⭐</span> Rate this Order
                  </h4>
                  <p style="margin: 4px 0 0 0; font-size: 0.85rem; color: var(--text-muted);">
                    Share your experience with <strong>${escapeHtml(order.farmerName || 'the farmer')}</strong> and harvest freshness.
                  </p>
                </div>
                <button type="button" class="btn btn-primary btn-sm" id="btnOpenReviewModal">
                  ⭐ Rate this order
                </button>
              </div>
            </div>
          `;
          setupReviewModalLogic(order, () => loadOrderDetail(orderId));
        }
      } catch (e) {
        console.warn("Could not check order review status:", e);
      }
    }
  }

  // Attach button listeners
  const retryPayBtn = document.getElementById("btnRetryOrderPayment");
  if (retryPayBtn) {
    retryPayBtn.onclick = async () => {
      retryPayBtn.disabled = true;
      await initiateRazorpayPaymentFlow([order.orderId], {
        onSuccess: async () => {
          await loadOrderDetail(orderId);
        },
        onFailure: async () => {
          await loadOrderDetail(orderId);
        }
      });
    };
  }

  const cancelBtn = document.getElementById("btnCancelPendingOrder");
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      showConfirmDialog({
        title: "✕ Cancel Order",
        message: `Are you sure you want to cancel order #${order.orderCode || order.orderId}? The produce will be returned to the farmer's inventory.`,
        confirmText: "Yes, Cancel Order",
        isDanger: true,
        onConfirm: async () => {
          cancelBtn.disabled = true;
          const uResp = await window.agriMandiApi.orders.updateStatus(order.orderId, "Cancelled");
          if (uResp.success) {
            showToast("Order cancelled successfully.");
            await loadOrderDetail(orderId);
          } else {
            cancelBtn.disabled = false;
          }
        }
      });
    };
  }

  const receivedBtn = document.getElementById("btnReceivedDispatchedOrder");
  if (receivedBtn) {
    receivedBtn.onclick = () => {
      showConfirmDialog({
        title: "✅ Confirm Delivery",
        message: `Did you receive your harvest of "${order.produceName}" in good condition? This will mark the order as delivered.`,
        confirmText: "Yes, I Received It",
        isDanger: false,
        onConfirm: async () => {
          receivedBtn.disabled = true;
          const uResp = await window.agriMandiApi.orders.updateStatus(order.orderId, "Delivered");
          if (uResp.success) {
            showToast("Order marked as delivered! Thank you for buying local.");
            await loadOrderDetail(orderId);
          } else {
            receivedBtn.disabled = false;
          }
        }
      });
    };
  }
}

/**
 * Handles the Review Order Modal dialog and submission
 */
function setupReviewModalLogic(order, onReviewSubmitted) {
  const modal = document.getElementById("reviewOrderModal");
  const openBtn = document.getElementById("btnOpenReviewModal");
  const closeBtn = document.getElementById("closeReviewModal");
  const cancelBtn = document.getElementById("cancelReviewModal");
  const form = document.getElementById("submitReviewForm");
  const starSelector = document.getElementById("starRatingSelector");
  const commentInput = document.getElementById("reviewCommentInput");
  const charCount = document.getElementById("reviewCharCount");
  const produceNameEl = document.getElementById("reviewProduceName");
  const orderIdInput = document.getElementById("reviewOrderId");
  const submitBtn = document.getElementById("submitReviewBtn");

  if (!modal || !form) return;

  let selectedRating = 5;

  const updateStarDisplay = (rating) => {
    selectedRating = rating;
    if (starSelector) {
      const starBtns = starSelector.querySelectorAll(".star-btn");
      starBtns.forEach(btn => {
        const starNum = parseInt(btn.getAttribute("data-star"), 10);
        if (starNum <= rating) {
          btn.classList.add("active");
          btn.textContent = "★";
        } else {
          btn.classList.remove("active");
          btn.textContent = "☆";
        }
      });
    }
  };

  const closeModal = () => {
    modal.classList.remove("active");
  };

  if (openBtn) {
    openBtn.onclick = () => {
      if (orderIdInput) orderIdInput.value = order.orderId;
      if (produceNameEl) produceNameEl.textContent = `Crop: ${order.produceName} (from ${order.farmerName || 'Farmer'})`;
      if (commentInput) commentInput.value = "";
      if (charCount) charCount.textContent = "0/300";
      updateStarDisplay(5);
      modal.classList.add("active");
    };
  }

  if (closeBtn) closeBtn.onclick = closeModal;
  if (cancelBtn) cancelBtn.onclick = closeModal;
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };

  if (starSelector) {
    starSelector.onclick = (e) => {
      const starBtn = e.target.closest(".star-btn");
      if (starBtn) {
        const star = parseInt(starBtn.getAttribute("data-star"), 10);
        if (star >= 1 && star <= 5) updateStarDisplay(star);
      }
    };
  }

  if (commentInput && charCount) {
    commentInput.oninput = () => {
      const len = commentInput.value.length;
      charCount.textContent = `${len}/300`;
      if (len > 300) {
        charCount.style.color = "var(--danger)";
      } else {
        charCount.style.color = "var(--text-light)";
      }
    };
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const comment = commentInput ? commentInput.value.trim() : "";
    if (comment.length > 300) {
      showToast("Comment cannot exceed 300 characters.", "error");
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting Review...";
    }

    try {
      const resp = await window.agriMandiApi.reviews.create({
        order_id: order.orderId,
        rating: selectedRating,
        comment: comment || null
      });

      if (resp.success) {
        showToast("Review submitted successfully! Thank you for your feedback.");
        closeModal();
        if (typeof onReviewSubmitted === "function") {
          await onReviewSubmitted();
        }
      } else {
        showToast(resp.error || "Failed to submit review.", "error");
      }
    } catch (err) {
      showToast(err.message || "Failed to submit review.", "error");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "★ Submit Review";
      }
    }
  };
}

// ==============================================================================
// 4.8. NOTIFICATION SYSTEM IMPLEMENTATION (Header Bell & Alerts)
// ==============================================================================

let notificationsListCache = [];
let notifIntervalTimer = null;

async function initNotificationSystem() {
  const bellBtn = document.getElementById("navBellBtn");
  const dropdown = document.getElementById("notifDropdown");
  const markAllBtn = document.getElementById("notifMarkAllReadBtn");
  const notifListEl = document.getElementById("notifList");
  const mobileAlertsBtn = document.getElementById("mobileNavAlertsBtn");

  if (!bellBtn || !dropdown) return;

  // Toggle dropdown on click
  bellBtn.onclick = (e) => {
    e.stopPropagation();
    dropdown.classList.toggle("show");
  };

  if (mobileAlertsBtn) {
    mobileAlertsBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropdown.classList.toggle("show");
    };
  }

  // Close dropdown on outside click
  document.addEventListener("click", (e) => {
    if (!dropdown.contains(e.target) && e.target !== bellBtn && e.target !== mobileAlertsBtn) {
      dropdown.classList.remove("show");
    }
  });

  // Mark all read button
  if (markAllBtn) {
    markAllBtn.onclick = async (e) => {
      e.stopPropagation();
      await window.agriMandiApi.notifications.markAllRead();
      notificationsListCache.forEach(n => n.isRead = true);
      renderNotificationsList();
      updateNotificationBadges();
      showToast("All notifications marked as read.");
    };
  }

  // Click on individual notification item
  if (notifListEl) {
    notifListEl.onclick = async (e) => {
      const item = e.target.closest(".notif-item");
      if (!item) return;

      const notifId = item.getAttribute("data-notif-id");
      const orderId = item.getAttribute("data-order-id");

      if (notifId) {
        await window.agriMandiApi.notifications.markRead(notifId);
        const cached = notificationsListCache.find(n => String(n.id) === String(notifId));
        if (cached) cached.isRead = true;
        renderNotificationsList();
        updateNotificationBadges();
      }

      dropdown.classList.remove("show");

      if (orderId) {
        const user = window.agriMandiSupabase ? await window.agriMandiSupabase.getCurrentUser() : null;
        if (user && user.role === "farmer") {
          if (window.location.pathname.includes("farmer-dashboard")) {
            const ordersTabBtn = document.getElementById("tabOrdersBtn");
            if (ordersTabBtn) ordersTabBtn.click();
          } else {
            window.location.href = "farmer-dashboard.html";
          }
        } else {
          window.location.href = `order-detail.html?orderId=${encodeURIComponent(orderId)}`;
        }
      }
    };
  }

  // Initial load
  await refreshNotifications();

  // Auto-refresh notifications every 60 seconds (1 minute)
  if (!notifIntervalTimer) {
    notifIntervalTimer = setInterval(refreshNotifications, 60000);
  }
}

async function refreshNotifications() {
  if (!window.agriMandiApi || !window.agriMandiApi.notifications) return;

  const resp = await window.agriMandiApi.notifications.list();
  if (resp.success && Array.isArray(resp.data)) {
    notificationsListCache = resp.data;
    renderNotificationsList();
    updateNotificationBadges();
  }
}

function updateNotificationBadges() {
  const unreadCount = notificationsListCache.filter(n => !n.isRead).length;
  const badges = document.querySelectorAll("#navBellBadge, #mobileNavAlertsBadge");
  badges.forEach(b => {
    b.textContent = unreadCount;
    b.style.display = unreadCount > 0 ? "inline-flex" : "none";
  });
}

function renderNotificationsList() {
  const notifListEl = document.getElementById("notifList");
  if (!notifListEl) return;

  if (notificationsListCache.length === 0) {
    notifListEl.innerHTML = `
      <li style="padding: 28px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
        No notifications yet.
      </li>
    `;
    return;
  }

  notifListEl.innerHTML = notificationsListCache.map(n => {
    let icon = "🔔";
    if (n.type === "order_received") icon = "🛒";
    else if (n.type === "order_accepted") icon = "✅";
    else if (n.type === "order_dispatched") icon = "🚚";
    else if (n.type === "order_delivered") icon = "🎉";
    else if (n.type === "order_rejected") icon = "⚠️";
    else if (n.type === "order_cancelled") icon = "✕";

    return `
      <li class="notif-item ${!n.isRead ? 'unread' : ''}" data-notif-id="${escapeHtml(n.id)}" data-order-id="${escapeHtml(n.orderId || '')}">
        <div class="notif-icon">${icon}</div>
        <div class="notif-content">
          <div class="notif-title">${escapeHtml(n.title)}</div>
          <div class="notif-msg">${escapeHtml(n.message)}</div>
          <div class="notif-time">${formatDateTime(n.createdAt)}</div>
        </div>
        ${!n.isRead ? '<div class="notif-dot"></div>' : ''}
      </li>
    `;
  }).join("");
}

// ==============================================================================
// 5. ORDER SUCCESS LOGIC (order-success.html)
// ==============================================================================

async function initOrderSuccess() {
  const orderBox = document.getElementById("orderSummaryDetails");
  if (!orderBox) return;

  const urlParams = new URLSearchParams(window.location.search);
  const orderId = urlParams.get("orderId");
  const rawOrderIds = urlParams.get("orderIds");
  const allOrderIds = rawOrderIds ? rawOrderIds.split(",").map(s => s.trim()).filter(Boolean) : [];

  if (!orderId) {
    orderBox.innerHTML = `
      <div style="text-align: center; padding: 24px; color: var(--text-muted);">
        <p>No order ID specified.</p>
        <a href="buyer-dashboard.html" class="btn btn-primary btn-sm">Return to Marketplace</a>
      </div>
    `;
    return;
  }

  orderBox.innerHTML = `
    <div style="text-align: center; padding: 24px; color: var(--text-muted);">
      <div class="loading-spinner"></div>
      <p style="margin-top: 10px;">Loading verified order details from server...</p>
    </div>
  `;

  const resp = await window.agriMandiApi.orders.get(orderId);

  if (!resp.success || !resp.data) {
    orderBox.innerHTML = `
      <div style="text-align: center; padding: 24px; color: var(--text-muted);">
        <p>Could not retrieve order details: ${escapeHtml(resp.error)}</p>
        <a href="buyer-dashboard.html" class="btn btn-outline btn-sm">Browse Marketplace</a>
      </div>
    `;
    return;
  }

  const order = resp.data;
  const extraCount = allOrderIds.length > 1 ? allOrderIds.length - 1 : 0;

  // Prominent Order Code Display & Track Order Button
  const codeBadge = document.getElementById("successOrderCodeBadge");
  if (codeBadge) {
    const primaryLabel = `Order #${escapeHtml(order.orderCode || order.orderId.substring(0, 8).toUpperCase())}`;
    codeBadge.textContent = extraCount > 0 ? `${primaryLabel} (+${extraCount} more)` : primaryLabel;
  }
  const trackBtn = document.getElementById("trackOrderActionBtn");
  if (trackBtn) {
    trackBtn.href = `order-detail.html?orderId=${encodeURIComponent(order.orderId)}`;
  }

  orderBox.innerHTML = `
    <div class="order-summary-header">
      <div>
        <div class="order-id">Order ID: #${escapeHtml(order.orderCode || order.orderId.substring(0, 8).toUpperCase())}</div>
        <small style="color: var(--text-muted);">Date: ${formatDateTime(order.orderDate || order.createdAt)}</small>
      </div>
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        ${getStatusBadge(order.status || 'Pending')}
        ${getPaymentBadge(order)}
      </div>
    </div>

    ${allOrderIds.length > 1 ? `
      <div class="summary-row">
        <span>All Cart Orders:</span>
        <span><strong>${allOrderIds.map(id => `#${escapeHtml(id)}`).join(", ")}</strong></span>
      </div>
    ` : ''}

    <div class="summary-row">
      <span>Item:</span>
      <strong style="color: var(--text-main);">${escapeHtml(order.produceName)}</strong>
    </div>

    <div class="summary-row">
      <span>Quantity:</span>
      <span>${order.quantity} ${escapeHtml(order.unit || 'Kg')}</span>
    </div>

    <div class="summary-row">
      <span>Rate:</span>
      <span>${formatCurrency(order.unitPrice)} / ${escapeHtml(order.unit || 'Kg')}</span>
    </div>

    <div class="summary-row">
      <span>Farmer / Source:</span>
      <span>${escapeHtml(order.farmerName || 'Verified Grower')} (📍 ${escapeHtml(order.farmerLocation || 'India')})</span>
    </div>

    <div class="summary-row">
      <span>Delivery To:</span>
      <span>${escapeHtml(order.deliveryAddress)}</span>
    </div>

    <div class="summary-row">
      <span>Payment Method:</span>
      <span>${escapeHtml(getPaymentMethodLabel(order))}</span>
    </div>

    ${order.razorpayPaymentId ? `
      <div class="summary-row">
        <span>Transaction ID:</span>
        <code>${escapeHtml(order.razorpayPaymentId)}</code>
      </div>
    ` : ''}

    <div class="summary-row">
      <span>Est. Delivery:</span>
      <span>${escapeHtml(order.estimatedDelivery || '3-5 Business Days')}</span>
    </div>

    <div class="summary-row total-row">
      <span>${order.paymentStatus === 'paid' ? 'Total Paid:' : 'Total Payable:'}</span>
      <span>${formatCurrency(order.totalPrice)}</span>
    </div>
  `;
}

// ==============================================================================
// 6. GLOBAL NAVIGATION & IDENTITY STATE
// ==============================================================================

async function updateNavigationState() {
  const path = window.location.pathname;
  const links = document.querySelectorAll(".nav-link");
  links.forEach(link => {
    const href = link.getAttribute("href");
    if (href && path.includes(href) && href !== "#") {
      link.classList.add("active");
    }
  });

  // Highlight active mobile bottom nav link
  const mobileLinks = document.querySelectorAll(".mobile-nav-link");
  mobileLinks.forEach(link => {
    const href = link.getAttribute("href");
    if (href && path.includes(href) && href !== "#") {
      link.classList.add("active");
    } else if (href && !path.includes(href) && href !== "#") {
      link.classList.remove("active");
    }
  });

  // Always update cart count badge across pages
  updateCartBadges();

  if (!window.agriMandiSupabase) return;

  const user = await window.agriMandiSupabase.getCurrentUser();
  const userBadge = document.getElementById("navUserBadge");
  const loginBtn = document.getElementById("navLoginBtn");
  const registerBtn = document.getElementById("navRegisterBtn");
  const notifContainer = document.getElementById("navNotifContainer");
  const cartBtn = document.getElementById("navCartBtn");
  const navOrdersLink = document.getElementById("navOrdersLink");
  const mobileAccountBtn = document.getElementById("mobileNavAccountBtn");

  if (cartBtn) {
    const cart = getCart();
    if (cart.length > 0 || !user || user.role === "buyer" || path.includes("buyer") || path.includes("cart") || path.includes("order")) {
      cartBtn.style.display = "inline-flex";
    }
  }

  if (userBadge && user) {
    const roleLabel = user.role === "farmer" ? "🚜 FARMER" : "🛒 BUYER";
    userBadge.textContent = `${roleLabel} | ${user.name} • Sign Out`;
    userBadge.style.display = "inline-flex";
    userBadge.style.cursor = "pointer";
    userBadge.title = "Click to sign out";
    userBadge.onclick = async () => {
      if (confirm(`Do you want to sign out from ${user.name}?`)) {
        await window.agriMandiSupabase.signOut();
        showToast("Signed out successfully.");
        setTimeout(() => {
          window.location.href = "login.html";
        }, 500);
      }
    };
    if (loginBtn) loginBtn.style.display = "none";
    if (registerBtn) registerBtn.style.display = "none";
    if (notifContainer) notifContainer.style.display = "block";
    if (navOrdersLink && user.role === "buyer") navOrdersLink.style.display = "";

    if (mobileAccountBtn) {
      mobileAccountBtn.onclick = async (e) => {
        e.preventDefault();
        if (confirm(`Signed in as ${user.name} (${user.role}). Sign out?`)) {
          await window.agriMandiSupabase.signOut();
          showToast("Signed out.");
          window.location.href = "login.html";
        }
      };
    }
  } else {
    if (userBadge) userBadge.style.display = "none";
    if (loginBtn) loginBtn.style.display = "";
    if (registerBtn) registerBtn.style.display = "";
  }
}

function initThemeToggle() {
  const toggleBtns = document.querySelectorAll(".theme-toggle-btn");
  const updateIcons = (isDark) => {
    document.querySelectorAll(".theme-icon").forEach(icon => {
      icon.textContent = isDark ? "☀️" : "🌙";
    });
  };

  const currentTheme = document.documentElement.getAttribute("data-theme") || "light";
  updateIcons(currentTheme === "dark");

  toggleBtns.forEach(btn => {
    btn.onclick = () => {
      const isCurrentlyDark = document.documentElement.getAttribute("data-theme") === "dark";
      const newTheme = isCurrentlyDark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", newTheme);
      localStorage.setItem("agrimandi_theme", newTheme);
      updateIcons(newTheme === "dark");
    };
  });
}

// ==============================================================================
// 6. SAVED ITEMS & FARMERS LOGIC (saved.html) (Feature 4)
// ==============================================================================

function initSavedPage() {
  const produceGrid = document.getElementById("savedProduceGrid");
  const farmersGrid = document.getElementById("savedFarmersGrid");
  if (!produceGrid && !farmersGrid) return;

  const tabProduce = document.getElementById("tabSavedProduce");
  const tabFarmers = document.getElementById("tabSavedFarmers");
  const contentProduce = document.getElementById("savedProduceTabContent");
  const contentFarmers = document.getElementById("savedFarmersTabContent");

  if (tabProduce && tabFarmers && contentProduce && contentFarmers) {
    tabProduce.onclick = () => {
      tabProduce.classList.add("active");
      tabFarmers.classList.remove("active");
      contentProduce.style.display = "block";
      contentFarmers.style.display = "none";
    };
    tabFarmers.onclick = () => {
      tabFarmers.classList.add("active");
      tabProduce.classList.remove("active");
      contentProduce.style.display = "none";
      contentFarmers.style.display = "flex";
      contentFarmers.style.flexDirection = "column";
    };
  }

  initProductDetailModalHandlers();
  initPurchaseModal();

  // Click handler on produce grid (Add to Cart, Buy Now, Remove Heart, View Detail)
  if (produceGrid) {
    produceGrid.addEventListener("click", (e) => {
      const favBtn = e.target.closest("[data-fav-crop-id]");
      if (favBtn) {
        e.stopPropagation();
        const id = favBtn.getAttribute("data-fav-crop-id");
        toggleProduceFavorite(id, favBtn);
        setTimeout(renderSavedPageContent, 200);
        return;
      }

      const detailBtn = e.target.closest("[data-detail-id]");
      if (detailBtn) {
        const id = detailBtn.getAttribute("data-detail-id");
        openProductDetailModal(id);
        return;
      }

      const buyBtn = e.target.closest("[data-buy-id]");
      if (buyBtn) {
        const id = buyBtn.getAttribute("data-buy-id");
        openPurchaseModal(id);
        return;
      }

      const cartBtn = e.target.closest("[data-cart-id]");
      if (cartBtn) {
        const id = cartBtn.getAttribute("data-cart-id");
        const item = buyerFavorites.produce.find(p => String(p.id) === String(id));
        if (item && item.isAvailable !== false) {
          addToCart(item, 1);
        }
      }
    });
  }

  // Click handler on farmers grid
  if (farmersGrid) {
    farmersGrid.addEventListener("click", (e) => {
      const removeBtn = e.target.closest(".remove-saved-farmer");
      if (removeBtn) {
        const fid = removeBtn.getAttribute("data-farmer-id");
        toggleFarmerFavorite(fid, null);
        setTimeout(renderSavedPageContent, 200);
      }
    });
  }

  renderSavedPageContent();
}

async function renderSavedPageContent() {
  const produceGrid = document.getElementById("savedProduceGrid");
  const farmersGrid = document.getElementById("savedFarmersGrid");
  const countProduce = document.getElementById("savedProduceCount");
  const countFarmers = document.getElementById("savedFarmersCount");

  try {
    const resp = await window.agriMandiApi.favorites.list();
    if (resp.success && resp.data) {
      buyerFavorites.produce = resp.data.produce || [];
      buyerFavorites.farmers = resp.data.farmers || [];
      buyerFavorites.produceIds = new Set(resp.data.produceIds || []);
      buyerFavorites.farmerIds = new Set(resp.data.farmerIds || []);
      saveLocalFavorites(buyerFavorites.produceIds, buyerFavorites.farmerIds);
      updateFavBadges();
    }
  } catch (err) {
    console.warn("Could not fetch remote favorites for saved page", err);
  }

  if (countProduce) countProduce.textContent = buyerFavorites.produce.length;
  if (countFarmers) countFarmers.textContent = buyerFavorites.farmers.length;

  // Render produce
  if (produceGrid) {
    if (buyerFavorites.produce.length === 0) {
      produceGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-icon">❤️</div>
          <h3>${t("saved.emptyProduce") || "No saved produce listings yet."}</h3>
          <p>Browse fresh harvests from local farmers and tap the heart icon to save your favourites.</p>
          <a href="buyer-dashboard.html" class="btn btn-primary" style="margin-top: 14px;">🌾 Explore Marketplace</a>
        </div>
      `;
    } else {
      produceGrid.innerHTML = buyerFavorites.produce.map(item => {
        const isAvail = item.isAvailable !== false && Number(item.quantity) > 0;
        return `
          <div class="produce-card ${isAvail ? '' : 'unavailable'}">
            <div class="produce-card-img-wrapper" data-detail-id="${escapeHtml(item.id)}" style="cursor: pointer;" title="Click to view harvest details and reviews">
              <button type="button" class="card-fav-btn active" data-fav-crop-id="${escapeHtml(item.id)}" title="Remove from Saved" aria-label="Favorite">
                ❤️
              </button>
              ${!isAvail ? `<span class="unavailable-badge">${t("saved.unavailable") || "Unavailable / Sold Out"}</span>` : ''}
              <img 
                src="${sanitizeImageUrl(item.image, item.category)}" 
                alt="${escapeHtml(item.name)}" 
                class="produce-card-img" 
                onerror="this.src='${CATEGORY_IMAGES.Vegetables}'" 
              />
              <span class="badge badge-green card-category-badge">${escapeHtml(item.category || 'Produce')}</span>
            </div>
            <div class="produce-card-body">
              <h3 class="produce-card-title" data-detail-id="${escapeHtml(item.id)}" style="cursor: pointer;">${escapeHtml(item.name)}</h3>
              <div class="produce-meta-row">
                <span>👨‍🌾 ${escapeHtml(item.farmer_name || item.farmerName || 'Verified Farmer')}</span>
                <span>•</span>
                <span>📍 ${escapeHtml(item.location || 'India')}</span>
              </div>
              <div class="produce-rating-row" style="margin: 6px 0;" data-detail-id="${escapeHtml(item.id)}" role="button" tabindex="0">
                ${renderRatingBadge(item.rating, item.reviewCount)}
              </div>
              <div class="produce-details-box">
                <div>
                  <div class="price-tag">${formatCurrency(item.price)} <small>/ ${escapeHtml(item.unit || 'Kg')}</small></div>
                </div>
                <div class="stock-tag">
                  Available: <strong>${item.quantity || 0} ${escapeHtml(item.unit || 'Kg')}</strong>
                </div>
              </div>
              <div class="produce-card-actions">
                <button type="button" class="btn-add-cart" data-cart-id="${escapeHtml(item.id)}" ${!isAvail ? 'disabled' : ''} title="Add to Cart">
                  🛒 Add to Cart
                </button>
                <button type="button" class="btn btn-primary" data-buy-id="${escapeHtml(item.id)}" ${!isAvail ? 'disabled' : ''} title="Instant Checkout">
                  ${!isAvail ? 'Unavailable' : '⚡ Buy Now'}
                </button>
              </div>
            </div>
          </div>
        `;
      }).join("");
    }
  }

  // Render farmers
  if (farmersGrid) {
    if (buyerFavorites.farmers.length === 0) {
      farmersGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">👨‍🌾</div>
          <h3>${t("saved.emptyFarmers") || "No saved farmers yet."}</h3>
          <p>Bookmark your preferred local growers from harvest listings to quickly see their harvests.</p>
          <a href="buyer-dashboard.html" class="btn btn-primary" style="margin-top: 14px;">🌾 Explore Farmers</a>
        </div>
      `;
    } else {
      farmersGrid.innerHTML = buyerFavorites.farmers.map(farmer => `
        <div class="saved-farmer-card">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div style="width: 52px; height: 52px; border-radius: 50%; background: var(--primary-light); display: flex; align-items: center; justify-content: center; font-size: 1.6rem; color: var(--primary);">
              👨‍🌾
            </div>
            <div>
              <h3 style="margin: 0; font-size: 1.15rem; color: var(--text-main);">${escapeHtml(farmer.name)}</h3>
              <p style="margin: 2px 0 0; color: var(--text-muted); font-size: 0.88rem;">
                📍 ${escapeHtml(farmer.location || 'Maharashtra, India')} • <strong>${farmer.activeListingsCount || 0}</strong> active crop listings
              </p>
            </div>
          </div>
          <div style="display: flex; gap: 10px; align-items: center;">
            <a href="buyer-dashboard.html?farmerId=${encodeURIComponent(farmer.id)}" class="btn btn-primary btn-sm">
              🌾 View Crops
            </a>
            <button type="button" class="btn btn-outline btn-sm remove-saved-farmer" data-farmer-id="${escapeHtml(farmer.id)}" title="Remove from Saved">
              💔 Remove
            </button>
          </div>
        </div>
      `).join("");
    }
  }
}

// Global Initialization on DOMContentLoaded
document.addEventListener("DOMContentLoaded", async () => {
  initI18n();
  initThemeToggle();
  await enforceRoleGuards();
  await updateNavigationState();
  initAuthForms();
  initFarmerDashboard();
  initBuyerDashboard();
  initCartPage();
  initOrdersPage();
  initOrderDetailPage();
  initOrderSuccess();
  initSavedPage();
  await loadBuyerFavorites();
  await initNotificationSystem();
});

