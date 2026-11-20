// Craft "Add to your website" screen (/account/web/studio/websites/add): contact buttons, social links
// and the location map. renderWebsiteAdditions is the add branch of StudioRenderers.renderWebStudioWebsiteTool;
// bindWebsiteAdditions is the add block of StudioRenderers.loadMainShopWorkspace. Both run with this = StudioRenderers.
// Moved verbatim from the app script (index.html, then src/app/main.js).
import { AppController, AppUtils, SQLiteEngine, StudioRenderers } from '../../app/main.js';

export function renderWebsiteAdditions() {
  const store = SQLiteEngine.getStore();
  const field = (name, label, type = "url", placeholder = "") => `<label class="form-field"><span class="form-label">${label}</span><input class="form-input" name="${name}" type="${type}" maxlength="500" value="${AppUtils.escapeHTML(store[name] || "")}" placeholder="${placeholder}" ${type === "url" ? 'inputmode="url"' : ""}></label>`;
  return `<section class="studio-workspace-section"><form id="website-additions-form" class="studio-panel">
    <span class="studio-workspace-kicker">CONTACT &amp; DISCOVERY</span><h2>Add to your website</h2>
    <p class="studio-panel-note">Saved links, enabled contact buttons, and the location map are injected into the footer across published themes.</p>
    <div class="studio-dashboard-grid">${field("phone", "Phone number", "tel", "+254…")}
    <label class="form-field"><span class="form-label">WhatsApp button</span><span><input type="checkbox" name="whatsapp_enabled" ${store.whatsapp_enabled ? "checked" : ""}> Enabled</span></label>
    ${field("whatsapp_url", "WhatsApp link", "url", "https://wa.me/254…")}
    <label class="form-field"><span class="form-label">Chatbot contact button</span><span><input type="checkbox" name="chatbot_enabled" ${store.chatbot_enabled ? "checked" : ""}> Enabled</span></label>
    ${field("chatbot_url", "Chatbot or chat-service URL", "url", "https://…")}
    ${field("instagram_url", "Instagram")}${field("facebook_url", "Facebook")}${field("tiktok_url", "TikTok")}${field("youtube_url", "YouTube")}${field("x_url", "X")}
    ${field("location_name", "Location name", "text", "Main shop")}${field("location_address", "Location address", "text", "Street, town, country")}
    ${field("location_map_embed_url", "Map embed URL (optional)", "url", "https://www.google.com/maps…")}${field("location_map_link", "Map directions link (optional)", "url", "https://maps.google.com…")}</div>
    <p class="studio-panel-note">If map URLs are blank, a map and directions link are created from the location address.</p>
    <p id="website-additions-status" role="status" aria-live="polite"></p>
    <div class="studio-inline-actions"><button class="btn-primary" type="submit">Save additions</button><button class="btn-secondary" type="button" data-additions-publish>Publish changes</button></div>
  </form><div id="product-modal-container"></div></section>`;
}

export function bindWebsiteAdditions(currentContent, path) {
  if (path === "/account/web/studio/websites/add") {
    const additionsForm = currentContent.querySelector("#website-additions-form");
    const saveAdditions = async () => {
      if (!additionsForm) return false;
      const data = new FormData(additionsForm);
      const status = additionsForm.querySelector('[role="status"]');
      const fields = ["instagram_url", "facebook_url", "tiktok_url", "youtube_url", "x_url", "whatsapp_url", "chatbot_url", "location_map_embed_url", "location_map_link"];
      for (const name of fields) {
        const value = String(data.get(name) || "").trim();
        let valid = false;
        try {
          const url = new URL(value);
          valid = url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
        } catch {}
        if (value && !valid) {
          if (status) status.textContent = `${name.replaceAll("_", " ")} must be a valid HTTPS link.`;
          additionsForm.elements.namedItem(name)?.focus();
          return false;
        }
      }
      SQLiteEngine.updateStore({
        phone: String(data.get("phone") || "").trim(),
        whatsapp_enabled: data.get("whatsapp_enabled") === "on" ? 1 : 0,
        chatbot_enabled: data.get("chatbot_enabled") === "on" ? 1 : 0,
        location_name: String(data.get("location_name") || "").trim(),
        location_address: String(data.get("location_address") || "").trim(),
        ...Object.fromEntries(fields.map(name => [name, String(data.get(name) || "").trim()]))
      });
      try {
        AppController.cacheActiveTenantCatalog();
        if (!window.ShopSQLite) throw new Error("The app SQLite database is not ready.");
        await window.ShopSQLite.flush();
        if (status) status.textContent = "Saved on this device. Tap Publish changes here to send these settings live.";
        return true;
      } catch (error) {
        console.error("Website contact settings could not be saved.", error);
        if (status) status.textContent = error.message || "Could not save website additions.";
        return false;
      }
    };
    additionsForm?.addEventListener("submit", async event => {
      event.preventDefault();
      await saveAdditions();
    });
    const publishButton = additionsForm?.querySelector("[data-additions-publish]");
    publishButton?.addEventListener("click", async () => {
      if (!await saveAdditions()) return;
      publishButton.disabled = true;
      const status = additionsForm.querySelector('[role="status"]');
      try {
        const tenantId = AppController.getActiveTenant().id;
        const data = new FormData(additionsForm);
        const phone = String(data.get("phone") || "").trim();
        const store = {
          phone,
          whatsapp_enabled: data.get("whatsapp_enabled") === "on" ? 1 : 0,
          whatsapp_url: String(data.get("whatsapp_url") || "").trim() ||
            (phone.replace(/[^\d]/g, "") ? `https://wa.me/${phone.replace(/[^\d]/g, "")}` : ""),
          chatbot_enabled: data.get("chatbot_enabled") === "on" ? 1 : 0,
          location_name: String(data.get("location_name") || "").trim(),
          location_address: String(data.get("location_address") || "").trim(),
          ...Object.fromEntries(["instagram_url", "facebook_url", "tiktok_url", "youtube_url", "x_url", "chatbot_url", "location_map_embed_url", "location_map_link"]
            .map(name => [name, String(data.get(name) || "").trim()]))
        };
        const result = await AppController.cloudflareRequest(
          `/api/catalog?tenant=${encodeURIComponent(tenantId)}`,
          { method: "PATCH", body: JSON.stringify({ store }) },
          tenantId
        );
        if (status) status.textContent = `Published contact and location settings. Existing ${result.product_count} products and ${result.category_count} categories were left unchanged.`;
      } catch (error) {
        if (error.message?.includes("Publish the website catalog before publishing settings")) {
          if (status) status.textContent = "This site needs its first full catalog publish before settings can be published separately.";
          AppController.openCloudflarePublishModal();
        } else {
          console.error("Website settings could not be published.", error);
          if (status) status.textContent = error.message || "Could not publish website settings.";
        }
      } finally {
        publishButton.disabled = false;
      }
    });
  }
}

// Screen entry points. The router still draws this screen through the Craft workspace
// (renderMainShopWorkspace / loadMainShopWorkspace); mount() draws it on its own (its form wiring needs the workspace snapshot).
export function mount(root) {
  root.innerHTML = StudioRenderers.renderWebStudioWebsiteTool(StudioRenderers.webStudioPage("/account/web/studio/websites/add"));
}

export function unmount() {}
