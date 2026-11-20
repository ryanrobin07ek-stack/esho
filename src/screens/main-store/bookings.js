// Main Store bookings and holds (/store/bookings, old /account/customers/bookings). The branch of
// StudioRenderers.renderMainShopContent, run with this = StudioRenderers.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { AppUtils, StudioRenderers } from '../../app/main.js';

export function renderStoreBookings(bookings, currency, webProducts) {
  const maxHours = Number(this.getWorkspaceSetting("max_hold_hours", 24));
  return `<section class="studio-workspace-section">
    <p class="studio-panel-note">Hold requests are recorded for staff follow-up; they do not reserve stock or change POS inventory.</p>
    <form class="store-workspace-form" data-studio-form="booking-settings"><h2>Hold settings</h2><label>Maximum hold duration (hours)<input name="maxHoldHours" type="number" min="1" max="720" step="1" value="${maxHours}" required></label><button type="submit" class="btn-primary">Save hold settings</button><p role="status"></p></form>
    <form class="store-workspace-form" data-studio-form="booking-create"><h2>Create a product hold</h2><div class="studio-form-grid"><label>Product<select name="productId" required><option value="">Select a web product</option>${webProducts.map(product => `<option value="${product.id}">${AppUtils.escapeHTML(product.name)} · ${this.formatMainShopMoney(product.price, currency)}</option>`).join("")}</select></label><label>Quantity<input name="quantity" type="number" min="1" step="1" value="1" required></label><label>Customer name<input name="customerName" maxlength="120" required></label><label>Phone or email<input name="contact" maxlength="180" required></label><label>Hold duration in hours<input name="hours" type="number" min="1" max="${maxHours}" value="${maxHours}" required></label></div><button type="submit" class="btn-primary">Record hold</button><p role="status"></p></form>
    <article class="studio-panel"><div class="studio-panel-heading"><h2>Bookings &amp; holds</h2></div>${bookings.map(booking => {
      const expired = new Date(booking.expires_at).getTime() <= Date.now();
      return `<article class="studio-list-row"><div><strong>${AppUtils.escapeHTML(booking.product_name)} · ${booking.quantity}</strong><span>${AppUtils.escapeHTML(booking.customer_name)} · ${AppUtils.escapeHTML(booking.contact)} · Expires ${AppUtils.escapeHTML(booking.expires_at)}</span></div><div class="studio-row-end"><span>${expired ? "Expired" : AppUtils.escapeHTML(booking.status || "On hold")}</span>${!expired && booking.status !== "released" ? `<button type="button" class="btn-secondary" data-release-hold="${booking.id}">Release</button>` : ""}</div></article>`;
    }).join("") || `<p class="store-workspace-empty">No holds recorded yet.</p>`}</article></section>`;
}

// Screen entry points. The router still draws this screen through StudioRenderers.renderMainShopWorkspace(),
// which computes the shared Main Store figures this branch reads; mount() draws it the same way.
export function mount(root, snapshot, path = "/store/bookings") {
  root.innerHTML = StudioRenderers.renderMainShopContent(path, snapshot);
}

export function unmount() {}
