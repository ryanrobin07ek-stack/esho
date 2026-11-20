// Craft websites list (/account/web/studio/websites/list) and the website management cards.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { AppController, AppUtils, SQLiteEngine, StudioRenderers } from '../../app/main.js';

export const websiteManagementCards = {
  renderWebsiteManagementCards(websites, deleteLabel = "Delete web", ariaLabel = "Your websites") {
    const activeTenant = AppController.getActiveTenant();
    const visibleWebsites = websites
      .filter(website => website.id !== "main")
      .sort((a, b) => Number(b.id === activeTenant.id) - Number(a.id === activeTenant.id));
    const value = input => AppUtils.escapeHTML(String(input || "").trim() || "Not added yet");
    return `
      <section class="profile-page-websites" aria-label="${AppUtils.escapeHTML(ariaLabel)}">
        ${visibleWebsites.map(website => `
          <article class="profile-page-card profile-website-card">
            <header class="profile-website-card-heading">
              <div>
                <h2><a class="profile-website-settings-link" href="/account/profile/webs/${encodeURIComponent(website.id)}" data-route="/account/profile/webs/${encodeURIComponent(website.id)}">${AppUtils.escapeHTML(website.name)}</a></h2>
                <p class="profile-website-domain"><a href="https://${AppUtils.escapeHTML(website.hostname)}" target="_blank" rel="noopener">${AppUtils.escapeHTML(website.hostname)}</a></p>
              </div>
              <a class="profile-website-live" href="https://${AppUtils.escapeHTML(website.hostname)}" target="_blank" rel="noopener" aria-label="Open ${AppUtils.escapeHTML(website.name)} live website">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>
              </a>
            </header>
            ${website.id === activeTenant.id ? '<span class="profile-current-website-badge">Currently managing</span>' : ""}
            <div class="profile-page-details">
              <p>Store details: ${value(website.store.description)}</p>
              <p>Location: ${value(website.store.location_address || website.store.location)}</p>
              <p>Email: ${value(website.store.email)}</p>
              <p>Phone: ${value(website.store.phone)}</p>
              <p>${website.products.length} products · ${website.categories.length} categories</p>
            </div>
            <div class="website-management-actions">
              <button class="btn-primary" type="button" data-edit-website="${AppUtils.escapeHTML(website.id)}">Edit</button>
              <a class="btn-secondary" href="/account/profile/webs/${encodeURIComponent(website.id)}/domains" data-route="/account/profile/webs/${encodeURIComponent(website.id)}/domains">Domains</a>
              <a class="btn-secondary" href="/account/profile/webs/${encodeURIComponent(website.id)}/stats" data-route="/account/profile/webs/${encodeURIComponent(website.id)}/stats">Stats</a>
              <button class="btn-secondary profile-website-delete" type="button" data-delete-website="${AppUtils.escapeHTML(website.id)}"${website.id === "main" ? ' disabled title="The main Craft domain cannot be deleted."' : ""}>${deleteLabel}</button>
            </div>
            <button class="btn-primary website-management-manage" type="button" data-manage-website="${AppUtils.escapeHTML(website.id)}">Manage this web</button>
          </article>
        `).join("")}
      </section>`;
  },
};

export const websitesListScreen = {
  renderWebStudioWebsiteList() {
    const activeTenant = AppController.getActiveTenant();
    const activeStore = SQLiteEngine.getStore();
    const websites = AppController.tenantCatalogs()
      .filter(website => website && typeof website.tenant_id === "string")
      .map(website => ({
        id: website.tenant_id,
        name: website.name || website.store?.name || website.tenant_id,
        hostname: website.hostname || (website.tenant_id === "main" ? "rrobin.co.ke" : `${website.tenant_id}.rrobin.co.ke`),
        store: website.tenant_id === activeTenant.id ? activeStore : website.store || {},
        products: Array.isArray(website.products) ? website.products : [],
        categories: Array.isArray(website.categories) ? website.categories : []
      }));
    if (!websites.some(website => website.id === "main")) {
      websites.unshift({
        id: "main",
        name: "Craft",
        hostname: "rrobin.co.ke",
        store: activeTenant.id === "main" ? activeStore : {},
        products: [],
        categories: []
      });
    }
    if (!websites.some(website => website.id === activeTenant.id)) {
      websites.push({
        id: activeTenant.id,
        name: activeTenant.name || activeStore.name || activeTenant.id,
        hostname: activeTenant.hostname || `${activeTenant.id}.rrobin.co.ke`,
        store: activeStore,
        products: [],
        categories: []
      });
    }
    return `<section class="studio-workspace-section">
      <header class="website-management-heading">
        <div><h2>Your websites</h2><p>Choose a website to edit or manage.</p></div>
        <a class="btn-primary website-management-new" href="/account/web/studio/websites/webmaker" data-start-new-website>+ New web</a>
      </header>
      ${this.renderWebsiteManagementCards(websites)}
    </section>`;
  },
};

// Screen entry points. The router (handleRoute in src/app/main.js) still draws this screen
// itself, through StudioRenderers.renderWebStudioWebsiteTool(); mount()/unmount() draw and set up this one screen on their own.
export function mount(root) {
  root.innerHTML = StudioRenderers.renderWebStudioWebsiteList();
}

export function unmount() {}
