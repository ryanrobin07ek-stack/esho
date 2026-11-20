// Main Store products (/store/manage/products): the product list and its add, edit and delete editor.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { AppController, AppUtils, SQLiteEngine, StudioRenderers } from '../../app/main.js';

export const mainStoreProductsScreen = {
  renderMainStoreProductManagement(snapshot) {
    const products = snapshot.products || [];
    const rows = products.map((product, index) => {
      const image = product.imageUri || product.webProduct?.images?.[0] || product.posProduct?.imageUri || "";
      return `<article class="main-store-product-row" data-main-product-row data-name="${AppUtils.escapeHTML(String(product.name || "").toLocaleLowerCase())}" data-sku="${AppUtils.escapeHTML(String(product.sku || "").toLocaleLowerCase())}" data-category="${AppUtils.escapeHTML(String(product.categoryName || "").trim().toLocaleLowerCase())}" data-price="${Number(product.price) || 0}" data-stock="${product.stock == null ? "" : Number(product.stock)}" data-index="${index}">
        ${image
          ? `<img src="${AppUtils.escapeHTML(image)}" alt="" loading="lazy">`
          : `<span class="main-store-product-image-placeholder" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><circle cx="9" cy="10" r="2"/><path d="m4 16 5-4 3 2 3-3 5 5"/></svg></span>`}
        <div class="main-store-product-row-info">
          <strong title="${AppUtils.escapeHTML(product.name)}">${AppUtils.escapeHTML(product.name)}</strong>
          <span>${this.formatMainShopMoney(product.price, snapshot.currency || "KES")}</span>
        </div>
        <div class="main-store-product-actions">
          <button type="button" class="main-store-product-icon-button" data-main-product-edit="${index}" aria-label="Edit ${AppUtils.escapeHTML(product.name)}" title="Edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button>
          <button type="button" class="main-store-product-icon-button" data-main-product-delete="${index}" aria-label="Delete ${AppUtils.escapeHTML(product.name)}" title="Delete"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button>
        </div>
      </article>`;
    }).join("");
    return `<article class="bl-card main-store-product-manager">
      <header class="main-store-product-manager-header"><p>Add products or edit them in POS, Web, or both. Web changes need publishing to go live.</p><button type="button" data-main-product-add>Add product</button></header>
      <form class="main-store-product-form" data-main-store-product-form hidden>
        <input type="hidden" name="productIndex" value="">
        <div class="main-store-product-form-fields">
          <label>Product name<input name="name" maxlength="160" required></label>
          <label>Category<input name="category" maxlength="100" required></label>
          <label>Price<input name="price" type="number" min="0" step="0.01" required></label>
          <label>Cost price<input name="costPrice" type="number" min="0" step="0.01"></label>
          <label>Stock<input name="stock" type="number" min="0" step="1" required></label>
        </div>
        <div data-main-product-taxonomy></div>
        <div class="main-store-product-channels" aria-label="Save product to">
          <label><input type="checkbox" name="channels" value="pos" checked> POS</label>
          <label><input type="checkbox" name="channels" value="web" checked> Web</label>
        </div>
        <p class="main-store-product-status" data-main-product-status role="status" aria-live="polite"></p>
        <div class="main-store-product-actions"><button type="submit">Save product</button><button type="button" data-main-product-cancel>Cancel</button></div>
      </form>
      ${products.length ? `<div class="main-store-product-toolbar" data-main-product-toolbar>
        <input type="search" data-main-product-search placeholder="Search by name or SKU" aria-label="Search products" autocomplete="off">
        <select data-main-product-category-filter aria-label="Filter by category"><option value="">All categories</option>${[...new Map(products.map(product => [String(product.categoryName || "").trim().toLocaleLowerCase(), String(product.categoryName || "").trim()])).entries()]
          .filter(([key]) => key).sort((a, b) => a[1].localeCompare(b[1]))
          .map(([key, label]) => `<option value="${AppUtils.escapeHTML(key)}">${AppUtils.escapeHTML(label)}</option>`).join("")}</select>
        <select data-main-product-sort aria-label="Sort products"><option value="name">Name A to Z</option><option value="price-asc">Price low to high</option><option value="price-desc">Price high to low</option><option value="stock-asc">Stock low to high</option></select>
        <p class="main-store-product-status" data-main-product-count role="status" aria-live="polite"></p>
      </div>` : ""}
      <div class="main-store-product-list" data-main-product-list>${rows || `<p class="bl-empty">No products yet. Add one to start your catalogue.</p>`}</div>
      <p class="bl-empty" data-main-product-empty hidden>No products match your search.</p>
    </article>`;
  },
};

export const mainStoreProductsEvents = {
  bindMainStoreProductManagement(container, snapshot, path) {
    const form = container.querySelector("[data-main-store-product-form]");
    if (!form) return;
    const status = form.querySelector("[data-main-product-status]");
    const editField = form.querySelector('[name="productIndex"]');
    const fields = Object.fromEntries(["name", "category", "price", "costPrice", "stock"]
      .map(name => [name, form.querySelector(`[name="${name}"]`)]));
    const channelInputs = [...form.querySelectorAll('[name="channels"]')];
    const taxonomyHost = form.querySelector("[data-main-product-taxonomy]");
    // The Category text input above owns name="category"; the picker must not render a second category select.
    const renderTaxonomy = product => {
      if (!taxonomyHost || !window.EshopProductTaxonomy) return;
      const web = product?.webProduct;
      const pos = product?.posProduct;
      taxonomyHost.innerHTML = window.EshopProductTaxonomy.createProductTaxonomyFields({
        categoryId: web?.taxonomy_category_id || pos?.taxonomyCategoryId || "",
        categoryName: web?.taxonomy_category_name || "",
        customCategory: web?.taxonomy_custom_category || pos?.taxonomyCustomCategory || "",
        attributes: web?.taxonomy_attributes?.length ? web.taxonomy_attributes : pos?.taxonomyAttributes || [],
        storeCategoryFieldName: ""
      });
      window.EshopProductTaxonomy.bindProductTaxonomyFields(taxonomyHost);
    };
    const readTaxonomy = () => taxonomyHost?.firstElementChild && window.EshopProductTaxonomy
      ? window.EshopProductTaxonomy.readProductTaxonomyFields(form)
      : null;
    renderTaxonomy(null);
    const openForm = (product, index) => {
      form.reset();
      renderTaxonomy(product);
      editField.value = index == null ? "" : String(index);
      fields.name.value = product?.name || "";
      fields.category.value = product?.categoryName || "Uncategorized";
      fields.price.value = product?.price == null ? "" : String(product.price);
      fields.costPrice.value = product?.costPrice == null ? "" : String(product.costPrice);
      fields.stock.value = product?.stock == null ? "0" : String(product.stock);
      channelInputs.forEach(input => {
        input.checked = product
          ? input.value === "pos" ? Boolean(product.posProductId) : Boolean(product.webProductId)
          : true;
      });
      if (status) status.textContent = "";
      form.hidden = false;
      fields.name.focus();
    };

    const searchInput = container.querySelector("[data-main-product-search]");
    const filterSelect = container.querySelector("[data-main-product-category-filter]");
    const sortSelect = container.querySelector("[data-main-product-sort]");
    const productList = container.querySelector("[data-main-product-list]");
    const countLine = container.querySelector("[data-main-product-count]");
    const emptyLine = container.querySelector("[data-main-product-empty]");
    const applyProductView = () => {
      if (!productList) return;
      const query = String(searchInput?.value || "").trim().toLocaleLowerCase();
      const category = filterSelect?.value || "";
      const rows = [...productList.querySelectorAll("[data-main-product-row]")];
      const sorters = {
        name: (a, b) => a.dataset.name.localeCompare(b.dataset.name),
        "price-asc": (a, b) => Number(a.dataset.price) - Number(b.dataset.price),
        "price-desc": (a, b) => Number(b.dataset.price) - Number(a.dataset.price),
        // Untracked stock (blank) sorts last.
        "stock-asc": (a, b) => (a.dataset.stock === "" ? Infinity : Number(a.dataset.stock))
          - (b.dataset.stock === "" ? Infinity : Number(b.dataset.stock))
      };
      const sorter = sorters[sortSelect?.value] || sorters.name;
      rows.sort((a, b) => sorter(a, b) || Number(a.dataset.index) - Number(b.dataset.index))
        .forEach(row => productList.appendChild(row));
      let shown = 0;
      rows.forEach(row => {
        const match = (!query || row.dataset.name.includes(query) || row.dataset.sku.includes(query))
          && (!category || row.dataset.category === category);
        row.hidden = !match;
        if (match) shown += 1;
      });
      if (countLine) countLine.textContent = rows.length ? `Showing ${shown} of ${rows.length} products` : "";
      if (emptyLine) emptyLine.hidden = !rows.length || shown > 0;
    };
    searchInput?.addEventListener("input", applyProductView);
    filterSelect?.addEventListener("change", applyProductView);
    sortSelect?.addEventListener("change", applyProductView);
    applyProductView();

    container.querySelector("[data-main-product-add]")?.addEventListener("click", () => openForm(null, null));
    container.querySelector("[data-main-product-cancel]")?.addEventListener("click", () => {
      form.reset();
      form.hidden = true;
      if (status) status.textContent = "";
    });
    container.querySelectorAll("[data-main-product-edit]").forEach(button => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.mainProductEdit);
        const product = snapshot.products[index];
        if (!product) {
          AppUtils.showToast("That product is no longer available. Refresh the Store screen.", "danger");
          return;
        }
        openForm(product, index);
      });
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      const values = new FormData(form);
      const productIndex = String(values.get("productIndex") || "");
      const editingIndex = productIndex === "" ? -1 : Number(productIndex);
      const original = editingIndex < 0 ? null : snapshot.products[editingIndex];
      if (productIndex !== "" && !original) {
        if (status) status.textContent = "That product is no longer available. Refresh the Store screen and try again.";
        return;
      }
      const name = String(values.get("name") || "").trim();
      const categoryName = String(values.get("category") || "").trim();
      let sku = original?.sku || "";
      const price = Number(values.get("price"));
      const costText = String(values.get("costPrice") || "").trim();
      const costPrice = costText === "" ? null : Number(costText);
      const stock = Number(values.get("stock"));
      const channels = new Set(values.getAll("channels").map(String));
      const writePos = channels.has("pos");
      const writeWeb = channels.has("web");
      const taxonomy = readTaxonomy();
      let webSaved = false;
      let posSaved = false;

      if (!name || !categoryName || !Number.isFinite(price) || price < 0 ||
        (costPrice !== null && (!Number.isFinite(costPrice) || costPrice < 0)) ||
        !Number.isSafeInteger(stock) || stock < 0 || (!writePos && !writeWeb)) {
        if (status) status.textContent = "Enter a product name, category, valid prices and stock, and select POS or Web.";
        return;
      }
      if (!sku) {
        const existingSkus = new Set(snapshot.products.map(product => String(product.sku || "").toLocaleUpperCase()));
        do {
          sku = SQLiteEngine.generateProductSku();
        } while (existingSkus.has(sku.toLocaleUpperCase()));
      }
      if (sku && snapshot.products.some((product, index) =>
        index !== editingIndex && String(product.sku || "").toLocaleUpperCase() === sku.toLocaleUpperCase())) {
        if (status) status.textContent = "That SKU is already used by another catalogue product.";
        return;
      }

      submit.disabled = true;
      if (status) status.textContent = "Saving product…";
      try {
        let posProducts = await window.ShopPOS.listProducts();
        let posProduct = original?.posProductId
          ? posProducts.find(item => Number(item.id) === Number(original.posProductId))
          : sku ? posProducts.find(item => String(item.sku || "").toLocaleUpperCase() === sku.toLocaleUpperCase()) : null;
        let webProduct = original?.webProductId
          ? SQLiteEngine.getProductById(original.webProductId)
          : sku ? SQLiteEngine.select("products").find(item => String(item.sku || "").toLocaleUpperCase() === sku.toLocaleUpperCase()) : null;

        const ensurePosCategory = async () => {
          let category = (await window.ShopPOS.listCategories()).find(item =>
            item.name.trim().toLocaleLowerCase() === categoryName.toLocaleLowerCase());
          if (!category) {
            await window.ShopPOS.addCategory(categoryName);
            category = (await window.ShopPOS.listCategories()).find(item =>
              item.name.trim().toLocaleLowerCase() === categoryName.toLocaleLowerCase());
          }
          if (!category) throw new Error(`Could not create POS category "${categoryName}".`);
          return category;
        };
        const ensureWebCategory = () => {
          let category = SQLiteEngine.getCategories().find(item =>
            item.name.trim().toLocaleLowerCase() === categoryName.toLocaleLowerCase());
          if (!category) {
            SQLiteEngine.saveCategory({ name: categoryName });
            category = SQLiteEngine.getCategories().find(item =>
              item.name.trim().toLocaleLowerCase() === categoryName.toLocaleLowerCase());
          }
          if (!category) throw new Error(`Could not create Web category "${categoryName}".`);
          return category;
        };
        const saveWebProduct = () => {
          const category = ensureWebCategory();
          webProduct = SQLiteEngine.saveProduct({
            ...(webProduct || {}),
            ...(webProduct ? { id: webProduct.id } : {}),
            name, sku: sku || webProduct?.sku || "", category_id: category.id,
            price, cost_price: costPrice ?? 0, stock,
            ...(taxonomy ? {
              taxonomy_category_id: taxonomy.taxonomyCategoryId || null,
              taxonomy_category_name: taxonomy.taxonomyCategoryName || "",
              taxonomy_custom_category: taxonomy.taxonomyCustomCategory || null,
              taxonomy_attributes: taxonomy.taxonomyAttributes
            } : {}),
            images: webProduct?.images || [], status: webProduct?.status || "active"
          });
          sku = String(webProduct.sku || sku);
          webSaved = true;
        };
        const savePosProduct = async () => {
          const category = await ensurePosCategory();
          const id = await window.ShopPOS.saveProduct({
            ...(posProduct || {}),
            id: Number(posProduct?.id) || 0,
            name, sku: sku || posProduct?.sku || "", categoryId: category.id,
            price, buyingPrice: costPrice == null ? "" : costPrice, stock,
            imageUri: posProduct?.imageUri || webProduct?.images?.[0] || "",
            ...(taxonomy ? {
              taxonomyCategoryId: taxonomy.taxonomyCategoryId || "",
              taxonomyCustomCategory: taxonomy.taxonomyCustomCategory || "",
              taxonomyAttributes: taxonomy.taxonomyAttributes
            } : {}),
            lowStockThreshold: Number(posProduct?.lowStockThreshold) || 3
          });
          posProducts = await window.ShopPOS.listProducts();
          posProduct = posProducts.find(item => Number(item.id) === Number(id));
          if (!posProduct) throw new Error("The POS product saved, but could not be reloaded.");
          sku = String(posProduct.sku || sku);
          posSaved = true;
        };

        if (writeWeb && writePos && webProduct) saveWebProduct();
        if (writePos) {
          if (!posProduct && webProduct) {
            await this.addWebsiteProductToPos(Number(webProduct.id));
            posProducts = await window.ShopPOS.listProducts();
            posProduct = posProducts.find(item => String(item.sku || "") === String(webProduct.sku || ""));
          }
          await savePosProduct();
        }
        if (writeWeb && writePos) {
          await this.publishPosProduct(posProduct);
          if (taxonomy) {
            // publishPosProduct keeps the old web taxonomy when POS has none, so write the chosen value explicitly.
            const published = SQLiteEngine.select("products").find(item => String(item.sku || "") === String(posProduct.sku || ""));
            if (published) {
              SQLiteEngine.saveProduct({
                ...published, id: published.id,
                taxonomy_category_id: taxonomy.taxonomyCategoryId || null,
                taxonomy_category_name: taxonomy.taxonomyCategoryName || "",
                taxonomy_custom_category: taxonomy.taxonomyCustomCategory || null,
                taxonomy_attributes: taxonomy.taxonomyAttributes
              });
              AppController.cacheActiveTenantCatalog();
              await window.ShopSQLite.flush();
            }
          }
          webSaved = true;
        } else if (writeWeb) {
          saveWebProduct();
          AppController.cacheActiveTenantCatalog();
          await window.ShopSQLite.flush();
          await window.EshopInventoryBridge?.setLocalStock(AppController.getActiveTenant().id, webProduct.sku, stock);
        }
        await this.loadMainShopWorkspace(path);
        AppUtils.showToast("Product saved to the selected catalogue.");
      } catch (error) {
        console.error("Main Store product could not be saved.", error);
        const detail = error instanceof Error ? error.message : "Product could not be saved.";
        if (status) {
          status.textContent = webSaved && !posSaved
            ? `The Web copy was saved, but POS could not be updated: ${detail}`
            : posSaved && !webSaved
              ? `POS was saved, but Web could not be updated: ${detail}`
              : detail;
        }
        submit.disabled = false;
      }
    });

    container.querySelectorAll("[data-main-product-delete]").forEach(button => {
      button.addEventListener("click", async () => {
        const index = Number(button.dataset.mainProductDelete);
        const product = snapshot.products[index];
        if (!product) {
          AppUtils.showToast("That product is no longer available. Refresh the Store screen.", "danger");
          return;
        }
        const posId = Number(product.posProductId) || 0;
        const webId = Number(product.webProductId) || 0;
        const destinations = [posId ? "POS" : "", webId ? "Web" : ""].filter(Boolean).join(" and ");
        if (!window.confirm(`Delete "${product.name}" from ${destinations}? Recorded sales will remain.`)) return;
        button.disabled = true;
        const removed = [];
        try {
          if (posId) {
            await window.ShopPOS.deleteProduct(posId);
            removed.push("POS");
          }
          if (webId) {
            SQLiteEngine.deleteProduct(webId);
            removed.push("Web");
            AppController.cacheActiveTenantCatalog();
            await window.ShopSQLite.flush();
          }
          await this.loadMainShopWorkspace(path);
          AppUtils.showToast(`"${product.name}" was deleted from ${destinations}.`);
        } catch (error) {
          console.error("Main Store product could not be deleted from all selected channels.", error);
          const detail = error instanceof Error ? error.message : "Product could not be deleted.";
          AppUtils.showToast(
            removed.length ? `Removed from ${removed.join(" and ")}, but deletion was incomplete: ${detail}` : detail,
            "danger"
          );
          button.disabled = false;
        }
      });
    });
  },
};

// Screen entry points. The router (handleRoute in src/app/main.js) still draws this screen
// itself, through StudioRenderers.renderMainStoreManagement(); mount()/unmount() draw and set up this one screen on their own.
export function mount(root, snapshot, path = "/store/manage/products") {
  root.innerHTML = StudioRenderers.renderMainStoreProductManagement(snapshot);
  StudioRenderers.bindMainStoreProductManagement(root, snapshot, path);
}

export function unmount() {}
