// Main Store orders and payments (/store/orders, /store/payments; also the /store/sales view when the
// Business Lens is off). The branch of StudioRenderers.renderMainShopContent, run with this = StudioRenderers.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { AppUtils, SQLiteEngine, StudioRenderers } from '../../app/main.js';

export function renderStoreOrders(currency, metric, orderRows, paidSales, path, paymentActivityRows, sales, snapshot, webSales) {
  const orders = SQLiteEngine.select("orders", null, (a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const view = path === "/store/sales" ? "sales" : path === "/store/payments" ? "payments" : "orders";
  return `<section class="studio-workspace-section">
    ${view === "orders" ? `${this.renderUnifiedOrderList(snapshot, sales, currency)}
      <article class="studio-panel"><div class="studio-panel-heading"><h2>Website orders and bookings</h2><button type="button" class="btn-secondary studio-load-button" data-business-online-orders-load aria-label="Load online orders">Load</button></div>
        <p class="studio-panel-note" data-online-orders-status>${snapshot.remoteOrdersError ? AppUtils.escapeHTML(snapshot.remoteOrdersError) : "Load the latest website orders and bookings into the list above. They are stored privately for this shop."}</p>
        ${this.renderOrderAttentionSummary(snapshot.remoteOrders)}</article>
      ${this.renderOwnerAlertsPanel(snapshot)}
      ${this.renderDiscountPanel(snapshot)}`
      : view === "sales" ? `<div class="studio-metric-grid">${metric("Order value", this.formatMainShopMoney(webSales.reduce((sum, sale) => sum + sale.total, 0), currency))}${metric("Paid orders", paidSales.length)}${metric("Unpaid orders", orders.filter(order => !["paid", "completed"].includes(String(order.status || "").toLowerCase())).length)}</div><article class="studio-panel"><div class="studio-panel-heading"><h2>Sales history</h2></div>${orderRows(orders)}</article>`
        : `<article class="studio-panel"><div class="studio-panel-heading"><h2>Payment activity · all channels</h2></div>${paymentActivityRows || `<p class="store-workspace-empty">No payment activity recorded yet.</p>`}</article>`}
    </section>`;
}

// Screen entry points. The router still draws this screen through StudioRenderers.renderMainShopWorkspace(),
// which computes the shared Main Store figures this branch reads; mount() draws it the same way.
export function mount(root, snapshot, path = "/store/orders") {
  root.innerHTML = StudioRenderers.renderMainShopContent(path, snapshot);
}

export function unmount() {}
