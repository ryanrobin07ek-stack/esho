// Main Store categories (/store/manage/categories): list, add, rename and remove.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { AppController, AppUtils, SQLiteEngine, StudioRenderers } from '../../app/main.js';

export const mainStoreCategoriesScreen = {
  getMainStoreCategoryRecords(snapshot) {
    const categories = new Map();
    for (const category of SQLiteEngine.getCategories()) {
    const key = category.name.trim().toLocaleLowerCase();
    categories.set(key, { name: category.name, webCategory: category, posCategory: null });
    }
    for (const category of snapshot.posCategories || []) {
    const key = category.name.trim().toLocaleLowerCase();
    const record = categories.get(key) || { name: category.name, webCategory: null, posCategory: null };
    record.posCategory = category;
    categories.set(key, record);
    }
    return [...categories.values()].sort((a, b) => a.name.localeCompare(b.name));
  },

  renderMainStoreCategories(snapshot) {
    const categories = this.getMainStoreCategoryRecords(snapshot);
    const rows = categories.map((category, index) => {
    const products = (snapshot.products || []).filter(product =>
      String(product.categoryName || "").trim().toLocaleLowerCase() === category.name.trim().toLocaleLowerCase()).length;
    const sources = [category.posCategory ? "Store" : "", category.webCategory ? "Web" : ""].filter(Boolean).join(" · ");
    const protectedCategory = category.name.toLocaleLowerCase() === "other";
    return `<article class="main-store-category-row">
      <div class="main-store-category-row-info">
        <strong title="${AppUtils.escapeHTML(category.name)}">${AppUtils.escapeHTML(category.name)}</strong>
        <span>${products} products · ${sources || "Store"}</span>
      </div>
      <div class="main-store-product-actions">
        <button type="button" class="main-store-product-icon-button" data-main-category-open="${index}" aria-label="Products in ${AppUtils.escapeHTML(category.name)}" title="View and move products"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg></button>
        <button type="button" class="main-store-product-icon-button" data-main-category-edit="${index}" aria-label="Edit ${AppUtils.escapeHTML(category.name)}" title="Edit category" ${protectedCategory ? "disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button>
        <button type="button" class="main-store-product-icon-button" data-main-category-delete="${index}" aria-label="Delete ${AppUtils.escapeHTML(category.name)}" title="Delete category" ${protectedCategory ? "disabled" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button>
      </div>
    </article>`;
    }).join("");
    return `<article class="bl-card main-store-product-manager">
    <header class="main-store-product-manager-header"><p>Manage categories used by products in your Store and Web catalog.</p><button type="button" data-main-category-add>Add category</button></header>
    <form class="main-store-category-form" data-main-store-category-form hidden>
      <input type="hidden" name="originalName">
      <label>Category name<input name="name" maxlength="120" required></label>
      <p class="main-store-product-status" data-main-category-status role="status" aria-live="polite"></p>
      <div class="main-store-product-actions"><button type="submit">Save category</button><button type="button" data-main-category-cancel>Cancel</button></div>
    </form>
    <section class="main-store-category-contents" data-main-category-contents hidden>
      <header><strong data-category-contents-title></strong><button type="button" data-category-contents-close>Close</button></header>
      <div class="main-store-category-pick-list" data-category-contents-list></div>
      <div class="main-store-product-actions">
        <label class="main-store-category-pick"><input type="checkbox" data-category-select-all> Select all</label>
        <select data-category-move-target aria-label="Move selected products to"></select>
        <button type="button" data-category-move-selected disabled>Move selected</button>
      </div>
      <details>
        <summary>Add products from other categories</summary>
        <input type="search" data-category-add-search placeholder="Search products to add" aria-label="Search products to add" autocomplete="off">
        <div class="main-store-category-pick-list" data-category-add-list></div>
        <button type="button" data-category-add-selected disabled>Move selected here</button>
      </details>
      <p class="main-store-product-status" data-category-contents-status role="status" aria-live="polite"></p>
    </section>
    <div class="main-store-category-list">${rows || `<p class="bl-empty">No categories yet. Add one to organize your products.</p>`}</div>
    </article>`;
  },
};

export const mainStoreCategoriesEvents = {
  bindMainStoreCategories(container, snapshot, path) {
    const form = container.querySelector("[data-main-store-category-form]");
    if (!form) return;
    const status = form.querySelector("[data-main-category-status]");
    const originalField = form.querySelector('[name="originalName"]');
    const nameField = form.querySelector('[name="name"]');
    const categories = this.getMainStoreCategoryRecords(snapshot);
    const openForm = category => {
    form.reset();
    originalField.value = category?.name || "";
    nameField.value = category?.name || "";
    form.hidden = false;
    if (status) status.textContent = "";
    nameField.focus();
    };
    container.querySelector("[data-main-category-add]")?.addEventListener("click", () => openForm(null));
    container.querySelector("[data-main-category-cancel]")?.addEventListener("click", () => {
    form.reset();
    form.hidden = true;
    if (status) status.textContent = "";
    });
    container.querySelectorAll("[data-main-category-edit]").forEach(button => {
    button.addEventListener("click", () => {
      const category = categories[Number(button.dataset.mainCategoryEdit)];
      if (category) openForm(category);
    });
    });
    form.addEventListener("submit", async event => {
    event.preventDefault();
    const name = nameField.value.trim();
    const originalName = originalField.value.trim();
    const original = originalName
      ? categories.find(category => category.name.trim().toLocaleLowerCase() === originalName.toLocaleLowerCase())
      : null;
    if (!name) {
      if (status) status.textContent = "Enter a category name.";
      return;
    }
    if (categories.some(category =>
      category.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase() &&
      category.name.trim().toLocaleLowerCase() !== originalName.toLocaleLowerCase())) {
      if (status) status.textContent = `The category "${name}" already exists.`;
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    if (status) status.textContent = "Saving category…";
    try {
      if (original?.posCategory && original.name !== name) {
        await window.ShopPOS.renameCategory(original.posCategory.id, name);
      } else if (!original?.posCategory) {
        const posCategories = await window.ShopPOS.listCategories();
        if (!posCategories.some(category => category.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
          await window.ShopPOS.createCategory(name);
        }
      }
      if (original?.webCategory) {
        SQLiteEngine.saveCategory({ id: original.webCategory.id, name });
      } else if (!original) {
        const webCategory = SQLiteEngine.getCategories().find(category =>
          category.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
        if (!webCategory) SQLiteEngine.saveCategory({ name });
      }
      AppController.cacheActiveTenantCatalog();
      await window.ShopSQLite.flush();
      await this.loadMainShopWorkspace(path);
      AppUtils.showToast(original ? "Category updated." : "Category added.");
    } catch (error) {
      console.error("Store category could not be saved.", error);
      if (status) status.textContent = error instanceof Error ? error.message : "The category could not be saved.";
      submit.disabled = false;
    }
    });
    const panel = container.querySelector("[data-main-category-contents]");
    if (panel) {
      const key = value => String(value || "").trim().toLocaleLowerCase();
      const panelStatus = panel.querySelector("[data-category-contents-status]");
      const contentsList = panel.querySelector("[data-category-contents-list]");
      const addList = panel.querySelector("[data-category-add-list]");
      const moveTarget = panel.querySelector("[data-category-move-target]");
      const moveButton = panel.querySelector("[data-category-move-selected]");
      const addButton = panel.querySelector("[data-category-add-selected]");
      const addSearch = panel.querySelector("[data-category-add-search]");
      const selectAll = panel.querySelector("[data-category-select-all]");
      let openCategory = null;
      const pickRow = (product, index) =>
        `<label class="main-store-category-pick"><input type="checkbox" value="${index}"> <span>${AppUtils.escapeHTML(product.name)}${product.categoryName ? ` · ${AppUtils.escapeHTML(product.categoryName)}` : ""}</span></label>`;
      const checked = list => [...list.querySelectorAll('input[type="checkbox"]:checked')].map(input => Number(input.value));
      const refreshButtons = () => {
        moveButton.disabled = !checked(contentsList).length || !moveTarget.value;
        addButton.disabled = !checked(addList).length;
      };
      const renderPanel = () => {
        if (!openCategory) return;
        const products = snapshot.products || [];
        const inside = products.map((product, index) => ({ product, index }))
          .filter(entry => key(entry.product.categoryName) === key(openCategory.name));
        panel.querySelector("[data-category-contents-title]").textContent = `${openCategory.name} (${inside.length})`;
        contentsList.innerHTML = inside.map(entry => pickRow(entry.product, entry.index)).join("")
          || `<p class="bl-empty">No products in this category yet.</p>`;
        const query = key(addSearch.value);
        addList.innerHTML = products.map((product, index) => ({ product, index }))
          .filter(entry => key(entry.product.categoryName) !== key(openCategory.name)
            && (!query || key(entry.product.name).includes(query) || key(entry.product.sku).includes(query)))
          .slice(0, 100).map(entry => pickRow(entry.product, entry.index)).join("")
          || `<p class="bl-empty">No other products found.</p>`;
        moveTarget.innerHTML = `<option value="">Move to…</option>${categories
          .map((category, index) => ({ category, index }))
          .filter(entry => key(entry.category.name) !== key(openCategory.name))
          .map(entry => `<option value="${entry.index}">${AppUtils.escapeHTML(entry.category.name)}</option>`).join("")}`;
        selectAll.checked = false;
        refreshButtons();
      };
      const moveProducts = async (indexes, target) => {
        const items = indexes.map(index => snapshot.products[index]).filter(Boolean);
        if (!items.length || !target) return;
        panelStatus.textContent = `Moving ${items.length} product${items.length === 1 ? "" : "s"} to ${target.name}…`;
        moveButton.disabled = true;
        addButton.disabled = true;
        try {
          let posCategory = target.posCategory;
          let webCategory = target.webCategory;
          if (!posCategory && items.some(product => product.posProduct)) {
            await window.ShopPOS.addCategory(target.name);
            posCategory = (await window.ShopPOS.listCategories()).find(item => key(item.name) === key(target.name));
            if (!posCategory) throw new Error(`Could not create POS category "${target.name}".`);
          }
          if (!webCategory && items.some(product => product.webProduct)) {
            SQLiteEngine.saveCategory({ name: target.name });
            webCategory = SQLiteEngine.getCategories().find(item => key(item.name) === key(target.name));
            if (!webCategory) throw new Error(`Could not create Web category "${target.name}".`);
          }
          for (const product of items) {
            if (product.posProduct) {
              await window.ShopPOS.saveProduct({ ...product.posProduct, id: Number(product.posProduct.id), categoryId: posCategory.id });
            }
            if (product.webProduct) {
              SQLiteEngine.saveProduct({ ...product.webProduct, id: product.webProduct.id, category_id: webCategory.id });
            }
          }
          AppController.cacheActiveTenantCatalog();
          await window.ShopSQLite.flush();
          await this.loadMainShopWorkspace(path);
          AppUtils.showToast(`${items.length} product${items.length === 1 ? "" : "s"} moved to ${target.name}.`);
        } catch (error) {
          console.error("Store products could not be moved.", error);
          panelStatus.textContent = error instanceof Error ? error.message : "The products could not be moved.";
          refreshButtons();
        }
      };
      container.querySelectorAll("[data-main-category-open]").forEach(button => {
        button.addEventListener("click", () => {
          openCategory = categories[Number(button.dataset.mainCategoryOpen)] || null;
          if (!openCategory) return;
          addSearch.value = "";
          panelStatus.textContent = "";
          panel.hidden = false;
          renderPanel();
          panel.scrollIntoView?.({ block: "nearest" });
        });
      });
      panel.querySelector("[data-category-contents-close]").addEventListener("click", () => {
        panel.hidden = true;
        openCategory = null;
      });
      selectAll.addEventListener("change", () => {
        contentsList.querySelectorAll('input[type="checkbox"]').forEach(input => { input.checked = selectAll.checked; });
        refreshButtons();
      });
      contentsList.addEventListener("change", refreshButtons);
      addList.addEventListener("change", refreshButtons);
      moveTarget.addEventListener("change", refreshButtons);
      addSearch.addEventListener("input", renderPanel);
      moveButton.addEventListener("click", () =>
        moveProducts(checked(contentsList), categories[Number(moveTarget.value)]));
      addButton.addEventListener("click", () => moveProducts(checked(addList), openCategory));
    }
    container.querySelectorAll("[data-main-category-delete]").forEach(button => {
    button.addEventListener("click", async () => {
      const category = categories[Number(button.dataset.mainCategoryDelete)];
      if (!category) {
        AppUtils.showToast("That category is no longer available. Refresh the Store screen.", "danger");
        return;
      }
      if (!window.confirm(`Delete "${category.name}"? Products in the POS catalog will move to Other.`)) return;
      button.disabled = true;
      try {
        if (category.posCategory) await window.ShopPOS.deleteCategory(category.posCategory.id);
        if (category.webCategory) SQLiteEngine.deleteCategory(category.webCategory.id);
        AppController.cacheActiveTenantCatalog();
        await window.ShopSQLite.flush();
        await this.loadMainShopWorkspace(path);
        AppUtils.showToast("Category deleted.");
      } catch (error) {
        console.error("Store category could not be deleted.", error);
        AppUtils.showToast(error instanceof Error ? error.message : "The category could not be deleted.", "danger");
        button.disabled = false;
      }
    });
    });
  },
};

// Screen entry points. The router (handleRoute in src/app/main.js) still draws this screen
// itself, through StudioRenderers.renderMainStoreManagement(); mount()/unmount() draw and set up this one screen on their own.
export function mount(root, snapshot, path = "/store/manage/categories") {
  root.innerHTML = StudioRenderers.renderMainStoreCategories(snapshot);
  StudioRenderers.bindMainStoreCategories(root, snapshot, path);
}

export function unmount() {}
