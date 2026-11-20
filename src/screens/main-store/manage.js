// Main Store manage (/store/manage): the Products / Categories tabs.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { StudioRenderers } from '../../app/main.js';

export const mainStoreManageScreen = {
  renderMainStoreManagement(path, snapshot) {
    const categoryTab = path.endsWith("/categories");
    const productsPath = "/store/manage/products";
    const categoriesPath = "/store/manage/categories";
    return `<nav class="main-store-management-tabs" aria-label="Store management">
    <a href="${productsPath}" data-route="${productsPath}" ${categoryTab ? "" : 'class="is-active" aria-current="page"'}>Products</a>
    <a href="${categoriesPath}" data-route="${categoriesPath}" ${categoryTab ? 'class="is-active" aria-current="page"' : ""}>Categories</a>
    </nav>
    <section class="main-store-management-content" aria-live="polite">
    ${categoryTab ? this.renderMainStoreCategories(snapshot) : this.renderMainStoreProductManagement(snapshot)}
    </section>`;
  },
};

// Screen entry points. The router (handleRoute in src/app/main.js) still draws this screen
// itself, through StudioRenderers.renderMainShopContent(); mount()/unmount() draw and set up this one screen on their own.
export function mount(root, path, snapshot) {
  root.innerHTML = StudioRenderers.renderMainStoreManagement(path, snapshot);
}

export function unmount() {}
