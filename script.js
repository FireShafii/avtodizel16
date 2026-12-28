/* ==========================================================================
   АВТО ДИЗЕЛЬ — Telegram-конфигурация
   Впишите токен бота (получить у @BotFather) и chat_id менеджера или группы.
   Пока токен пустой — формы работают в резервном режиме: показывают номер
   заявки и подтверждение, а сообщение в Telegram не отправляется.
   ВАЖНО: статический сайт отдаёт этот файл всем посетителям, поэтому токен
   виден в исходном коде страницы. Для продакшена лучше проксировать отправку
   через серверную функцию (Cloudflare Worker / Vercel Function).
   ========================================================================== */
const TELEGRAM_CONFIG = {
  BOT_TOKEN: '9223033511:AAE9nQOWMRHMdtRZZy01FttV-nfSIQ6LODk',
  CHAT_ID: '7711772887',
};

/* ==========================================================================
   АВТО ДИЗЕЛЬ — interactions
   - mobile navigation + active section highlighting
   - catalog: instant search, category / condition filters, "show more" paging
   - product detail modal with photo gallery, full description and inline video
   - request modal prefilled from any CTA + Telegram delivery
   - 3-step B2B selector with inline validation + Telegram delivery
   ========================================================================== */

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopQuery = window.matchMedia("(min-width: 1260px)");
  const PLACEHOLDER_IMAGE = "img/catalog/placeholder.svg";

  const liveRegion = $("#live-region");

  function announce(message) {
    if (!liveRegion) return;
    liveRegion.textContent = "";
    window.setTimeout(() => {
      liveRegion.textContent = message;
    }, 40);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return entities[character] || character;
    });
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ----------------------------------------------------------------------
     Telegram delivery (Bot API)
     ---------------------------------------------------------------------- */
  function telegramReady() {
    return Boolean(
      String(TELEGRAM_CONFIG.BOT_TOKEN || "").trim() &&
        String(TELEGRAM_CONFIG.CHAT_ID || "").trim()
    );
  }

  function buildLeadMessage(fields) {
    const lines = ["<b>НОВАЯ ЗАЯВКА — АВТО ДИЗЕЛЬ</b>", ""];
    Object.entries(fields).forEach(([label, value]) => {
      if (value === undefined || value === null) return;
      const text = String(value).trim() || "—";
      lines.push(`<b>${escapeHtml(label)}:</b> ${escapeHtml(text)}`);
    });
    const sentAt = new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Europe/Moscow",
    }).format(new Date());
    lines.push("", `<i>Сайт fireshafii.github.io · ${escapeHtml(sentAt)} МСК</i>`);
    return lines.join("\n");
  }

  async function sendLeadToTelegram(fields) {
    if (!telegramReady()) return { ok: false, reason: "not-configured" };

    try {
      const response = await fetchWithTimeout(
        `https://api.telegram.org/bot${TELEGRAM_CONFIG.BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: TELEGRAM_CONFIG.CHAT_ID,
            text: buildLeadMessage(fields),
            parse_mode: "HTML",
            disable_web_page_preview: true,
          }),
        },
        15000
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.ok === false) {
        return { ok: false, reason: payload.description || `HTTP ${response.status}` };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : String(error) };
    }
  }

  function deliveryNote(result, requestId) {
    if (result.ok) {
      return `Заявка № ${requestId} отправлена менеджеру в Telegram — инженер свяжется с вами в течение 15 минут.`;
    }
    if (result.reason === "not-configured") {
      return `Telegram-бот ещё не подключён — заявка № ${requestId} сформирована. Инженер-менеджер свяжется с вами по телефону.`;
    }
    console.error("Telegram send failed:", result.reason);
    return `Не удалось отправить заявку в Telegram — она сформирована под № ${requestId}. Позвоните нам: 8 800 550-85-35 или 8 927 048-07-11.`;
  }

  /* ----------------------------------------------------------------------
     Mobile navigation
     ---------------------------------------------------------------------- */
  const header = $("#site-header");
  const navToggle = $(".nav-toggle");
  const primaryNav = $("#primary-nav");
  const pageRegions = [$("#main"), $("#contacts"), $(".skip-link")].filter(Boolean);

  function setMenu(open) {
    if (!header || !navToggle) return;
    header.classList.toggle("is-open", open);
    document.documentElement.classList.toggle("is-menu-open", open);
    pageRegions.forEach((region) => region.toggleAttribute("inert", open));
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  }

  function closeMenu() {
    if (header && header.classList.contains("is-open")) setMenu(false);
  }

  if (navToggle && primaryNav) {
    navToggle.addEventListener("click", () => {
      const opening = !header.classList.contains("is-open");
      setMenu(opening);
      if (opening) {
        window.requestAnimationFrame(() => {
          const firstLink = primaryNav.querySelector("a");
          if (firstLink) firstLink.focus({ preventScroll: true });
        });
      }
    });

    primaryNav.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) closeMenu();
    });

    header.addEventListener("click", (event) => {
      if (header.classList.contains("is-open") && event.target.closest("a")) {
        closeMenu();
      }
    });

    document.addEventListener("click", (event) => {
      if (!header.classList.contains("is-open")) return;
      if (event.target === header || !header.contains(event.target)) {
        closeMenu();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && header.classList.contains("is-open")) {
        closeMenu();
        navToggle.focus();
      }
    });

    const handleDesktopChange = (event) => {
      if (event.matches) closeMenu();
    };

    if (typeof desktopQuery.addEventListener === "function") {
      desktopQuery.addEventListener("change", handleDesktopChange);
    } else if (typeof desktopQuery.addListener === "function") {
      desktopQuery.addListener(handleDesktopChange);
    }
  }

  /* ----------------------------------------------------------------------
     Active section in navigation
     ---------------------------------------------------------------------- */
  const navLinks = $$(".primary-nav > a");
  const navSections = navLinks
    .map((link) => {
      const id = link.getAttribute("href").replace("#", "");
      return document.getElementById(id);
    })
    .filter(Boolean);

  function setActiveSection(id) {
    navLinks.forEach((link) => {
      const active = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  if ("IntersectionObserver" in window && navSections.length) {
    const heroSection = $(".hero");
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target === heroSection) {
            setActiveSection(null);
          } else {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: "-38% 0px -55% 0px", threshold: 0 }
    );
    navSections.forEach((section) => sectionObserver.observe(section));
    if (heroSection) sectionObserver.observe(heroSection);
  }

  /* ----------------------------------------------------------------------
     Shared helpers: dates, request IDs, validation
     ---------------------------------------------------------------------- */
  function makeRequestId() {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    let randomNumber = 0;

    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const buffer = new Uint32Array(1);
      window.crypto.getRandomValues(buffer);
      randomNumber = buffer[0] % 9000;
    } else {
      randomNumber = Math.floor(Math.random() * 9000);
    }

    return `AD-${day}${month}-${1000 + randomNumber}`;
  }

  function setFieldError(input, errorElement, show) {
    if (!input || !errorElement) return;
    errorElement.hidden = !show;
    if (show) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
  }

  function clearFieldError(input, errorElement) {
    setFieldError(input, errorElement, false);
  }

  function isValidPhone(value) {
    const digits = String(value).replace(/\D/g, "");
    if (digits.length === 11 && (digits[0] === "7" || digits[0] === "8")) return true;
    if (digits.length === 10 && digits[0] === "9") return true;
    return false;
  }

  function validateNameField(input, errorElement) {
    const valid = input.value.trim().length >= 2;
    setFieldError(input, errorElement, !valid);
    return valid;
  }

  function validatePhoneField(input, errorElement) {
    const valid = isValidPhone(input.value);
    setFieldError(input, errorElement, !valid);
    return valid;
  }

  // Фото, которое не загрузилось (локальный файл или доп. фото из галереи),
  // аккуратно заменяем заглушкой.
  document.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLImageElement && !target.dataset.fallback) {
        target.dataset.fallback = "1";
        target.src = PLACEHOLDER_IMAGE;
      }
    },
    true
  );

  /* ----------------------------------------------------------------------
     Request modal
     ---------------------------------------------------------------------- */
  const requestModal = $("#request-modal");
  const productModal = $("#product-modal");
  const modalPanel = requestModal ? $(".modal__panel", requestModal) : null;
  const modalFormView = $("#modal-form-view");
  const modalSuccessView = $("#modal-success-view");
  const modalTitle = $("#modal-title");
  const modalProduct = $("#modal-product");
  const modalProductMeta = $("#modal-product-meta");
  const modalForm = $("#modal-form");
  const modalName = $("#modal-name");
  const modalNameError = $("#modal-name-error");
  const modalPhone = $("#modal-phone");
  const modalPhoneError = $("#modal-phone-error");
  const modalModel = $("#modal-model");
  const modalComment = $("#modal-comment");
  const modalSubmit = $("#modal-submit");
  const modalRequestId = $("#modal-request-id");
  const modalSuccessTitle = $("#modal-success-title");
  const modalSendNote = $("#modal-send-note");
  const modalSubmitLabel = modalSubmit ? modalSubmit.innerHTML : "";

  let lastModalTrigger = null;
  let modalSending = false;
  let modalData = {
    product: "Коммерческое предложение по агрегатам и запчастям КАМАЗ",
    code: "КП / СЧЁТ",
    price: "",
  };

  function syncModalOpenState() {
    const anyOpen = Boolean(
      (requestModal && requestModal.open) || (productModal && productModal.open)
    );
    document.documentElement.classList.toggle("is-modal-open", anyOpen);
  }

  function clearModalErrors() {
    clearFieldError(modalName, modalNameError);
    clearFieldError(modalPhone, modalPhoneError);
  }

  function resetModalPayment() {
    if (!modalForm) return;
    const defaultPayment = modalForm.querySelector('input[name="modal-payment"][value="Безнал с НДС"]');
    if (defaultPayment) defaultPayment.checked = true;
  }

  function showModalFormView() {
    if (!modalFormView || !modalSuccessView) return;
    modalFormView.hidden = false;
    modalSuccessView.hidden = true;
    if (modalSendNote) {
      modalSendNote.hidden = true;
      modalSendNote.textContent = "";
    }
    if (modalSubmit) {
      modalSubmit.disabled = false;
      modalSubmit.innerHTML = modalSubmitLabel;
    }
    if (modalPanel) modalPanel.scrollTop = 0;
    if (modalName) modalName.focus({ preventScroll: true });
  }

  function restoreModalFocus() {
    if (!lastModalTrigger || !lastModalTrigger.isConnected) {
      if (navToggle) navToggle.focus({ preventScroll: true });
      return;
    }
    const isVisible = lastModalTrigger.getClientRects().length > 0;
    if (isVisible) {
      lastModalTrigger.focus({ preventScroll: true });
    } else if (navToggle) {
      navToggle.focus({ preventScroll: true });
    }
  }

  function requestLeadType(code) {
    if (code === "ПОДБОР") return "Запрос подбора";
    if (code === "КП / СЧЁТ") return "Запрос счёта / коммерческого предложения";
    return "Запрос счёта / наличия по позиции каталога";
  }

  function openRequestModal(trigger, returnTrigger = null) {
    if (!requestModal || !modalFormView || !modalSuccessView) return;

    closeMenu();
    lastModalTrigger = returnTrigger || trigger;

    modalData = {
      product: trigger.dataset.product || "Коммерческое предложение по агрегатам и запчастям КАМАЗ",
      code: trigger.dataset.code || "КП / СЧЁТ",
      price: trigger.dataset.price || "",
    };

    if (modalTitle) {
      modalTitle.textContent =
        trigger.dataset.modalTitle ||
        (trigger.dataset.price ? "Запросить счёт / наличие" : "Запросить счёт");
    }
    if (modalProduct) modalProduct.textContent = modalData.product;
    if (modalProductMeta) {
      const meta = [
        modalData.code,
        modalData.price ? `Стоимость: ${modalData.price}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      modalProductMeta.textContent = meta || "Наличие и цену уточним при запросе";
    }

    if (modalComment) modalComment.value = "";
    if (modalModel) modalModel.value = "";
    resetModalPayment();
    clearModalErrors();
    modalFormView.hidden = false;
    modalSuccessView.hidden = true;
    if (modalSendNote) {
      modalSendNote.hidden = true;
      modalSendNote.textContent = "";
    }
    if (modalSubmit) {
      modalSubmit.disabled = false;
      modalSubmit.innerHTML = modalSubmitLabel;
    }
    if (modalPanel) modalPanel.scrollTop = 0;

    if (!requestModal.open) requestModal.showModal();
    syncModalOpenState();

    window.requestAnimationFrame(() => {
      if (modalName) modalName.focus({ preventScroll: true });
    });
  }

  if (requestModal) {
    $$("[data-modal-open]").forEach((trigger) => {
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-controls", "request-modal");
      if (trigger.classList.contains("lot__cta") && trigger.dataset.product) {
        trigger.setAttribute("aria-label", `Запросить счёт / наличие: ${trigger.dataset.product}`);
      }
    });

    requestModal.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;

      const focusableSelector = [
        "a[href]",
        "button:not([disabled])",
        'input:not([disabled]):not([type="hidden"])',
        "textarea:not([disabled])",
        "select:not([disabled])",
        '[tabindex]:not([tabindex="-1"])',
      ].join(",");
      const focusable = $$(focusableSelector, requestModal).filter(
        (element) => element.getClientRects().length > 0 && !element.hidden
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !requestModal.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !requestModal.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-modal-open]");
      if (!trigger) return;
      event.preventDefault();
      openRequestModal(trigger);
    });

    requestModal.addEventListener("click", (event) => {
      const closer = event.target.closest("[data-modal-close]");
      if (closer) {
        requestModal.close();
        return;
      }

      const resetter = event.target.closest("[data-modal-reset]");
      if (resetter) {
        showModalFormView();
        return;
      }

      if (event.target === requestModal) {
        const rect = requestModal.getBoundingClientRect();
        const outside =
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom;
        if (outside) requestModal.close();
      }
    });

    requestModal.addEventListener("close", () => {
      syncModalOpenState();
      restoreModalFocus();
    });

    if (modalForm) {
      modalForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (modalSending) return;

        const nameValid = validateNameField(modalName, modalNameError);
        const phoneValid = validatePhoneField(modalPhone, modalPhoneError);

        if (!nameValid) {
          modalName.focus();
          return;
        }
        if (!phoneValid) {
          modalPhone.focus();
          return;
        }

        const id = makeRequestId();
        const paymentInput = modalForm.querySelector('input[name="modal-payment"]:checked');
        const position = [modalData.product, modalData.code].filter(Boolean).join(" · ");
        const fields = {
          "Тип заявки": requestLeadType(modalData.code),
          "Позиция и артикул": position,
          "Цена": modalData.price || "по запросу",
          "Модель техники / VIN": modalModel ? modalModel.value.trim() || "не указана" : "не указана",
          "Форма оплаты": paymentInput ? paymentInput.value : "не указана",
          "Имя / Организация": modalName.value.trim(),
          "Телефон": modalPhone.value.trim(),
          "Комментарий": modalComment ? modalComment.value.trim() : "",
          "Номер заявки": id,
        };

        if (modalRequestId) modalRequestId.textContent = id;
        modalSending = true;
        if (modalSubmit) {
          modalSubmit.disabled = true;
          modalSubmit.textContent = "Отправляем…";
        }

        const result = await sendLeadToTelegram(fields);

        modalSending = false;
        if (modalSubmit) {
          modalSubmit.disabled = false;
          modalSubmit.innerHTML = modalSubmitLabel;
        }

        const note = deliveryNote(result, id);
        if (modalSendNote) {
          modalSendNote.textContent = note;
          modalSendNote.hidden = false;
        }

        modalFormView.hidden = true;
        modalSuccessView.hidden = false;
        if (modalPanel) modalPanel.scrollTop = 0;
        if (modalSuccessTitle) modalSuccessTitle.focus({ preventScroll: true });
        announce(note);
      });

      [modalName, modalPhone].forEach((input) => {
        if (!input) return;
        input.addEventListener("blur", () => {
          if (!input.value.trim()) return;
          if (input === modalName) {
            validateNameField(modalName, modalNameError);
          } else {
            validatePhoneField(modalPhone, modalPhoneError);
          }
        });
        input.addEventListener("input", () => {
          if (input === modalName) {
            clearFieldError(modalName, modalNameError);
          } else {
            clearFieldError(modalPhone, modalPhoneError);
          }
        });
      });
    }
  }

  /* ----------------------------------------------------------------------
     Catalog: data, search, filters, pagination
     ---------------------------------------------------------------------- */
  const CATALOG_URL = "./data/catalog.json";
  const PAGE_SIZE = 12;

  const catalogState = {
    items: [],
    category: "all",
    condition: "all",
    query: "",
    visible: PAGE_SIZE,
  };
  const searchIndex = new Map();

  const catalogGrid = $("#catalog-grid");
  const catalogSearch = $("#catalog-search-input");
  const catalogSearchClear = $("#catalog-search-clear");
  const catalogFound = $("#catalog-found");
  const catalogStatus = $("#catalog-status");
  const catalogEmpty = $("#catalog-empty");
  const catalogMore = $("#catalog-more");
  const catalogMoreBtn = $("#catalog-more-btn");
  const catalogAllBtn = $("#catalog-all-btn");
  const catalogReset = $("#catalog-reset");
  const categoryChips = $$("[data-category]");
  const conditionChips = $$("[data-condition]");

  function normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/\s+/g, " ")
      .trim();
  }

  function itemPriceText(item) {
    if (item.priceText) return item.priceText;
    if (typeof item.price === "number" && Number.isFinite(item.price)) {
      const formatted = new Intl.NumberFormat("ru-RU", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(item.price);
      return `${formatted} р.`;
    }
    return "цена по запросу";
  }

  function itemHaystack(item) {
    return normalizeText(
      [
        item.title,
        item.oem,
        item.manufacturer,
        item.make,
        item.model,
        item.engineMake,
        item.engineModel,
        item.detailType,
        item.partKind,
        item.eco,
        item.condition,
        item.description,
      ]
        .filter(Boolean)
        .join(" ")
    );
  }

  function filteredItems() {
    const tokens = normalizeText(catalogState.query).split(" ").filter(Boolean);
    return catalogState.items.filter((item) => {
      if (catalogState.category !== "all" && item.category !== catalogState.category) return false;
      if (catalogState.condition !== "all" && item.condition !== catalogState.condition) return false;
      if (!tokens.length) return true;
      const haystack = searchIndex.get(item.id) || itemHaystack(item);
      return tokens.every((token) => haystack.includes(token));
    });
  }

  function specRow(label, value) {
    if (!value) return "";
    return `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
  }

  function cardSpecs(item) {
    const modelText = [item.make, item.model].filter(Boolean).join(" ");
    const engineText = [item.engineMake, item.engineModel].filter(Boolean).join(" ");
    return [
      specRow("Производитель", item.manufacturer),
      specRow("Модель техники", modelText),
      specRow("Тип детали", item.detailType),
      specRow("Эко-класс", item.eco),
      specRow("Двигатель", engineText),
      specRow("Вид запчасти", item.partKind),
    ]
      .filter(Boolean)
      .slice(0, 4)
      .join("");
  }

  /* ----------------------------------------------------------------------
     Inline video reviews (Yandex Disk public API / Google Drive / direct)
     ---------------------------------------------------------------------- */
  const YANDEX_DISK_API = "https://cloud-api.yandex.net/v1/disk/public/resources";
  let videoLoadSeq = 0;
  let videoCloseSeq = 0;

  function parseVideoUrl(url) {
    try {
      return new URL(url, window.location.href);
    } catch {
      return null;
    }
  }

  function yandexPublicKey(url) {
    const parsed = parseVideoUrl(url);
    if (!parsed) return "";
    if (!/(^|\.)(disk\.yandex\.(ru|com)|yadi\.sk)$/i.test(parsed.hostname)) return "";
    if (!/^\/i\/[^/]+\/?$/.test(parsed.pathname)) return "";
    return `${parsed.origin}${parsed.pathname.replace(/\/$/, "")}`;
  }

  function driveFileId(url) {
    const parsed = parseVideoUrl(url);
    if (!parsed || !/(^|\.)drive\.google\.com$/i.test(parsed.hostname)) return "";
    const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
    if (match) return match[1];
    return parsed.searchParams.get("id") || "";
  }

  function youtubeVideoId(url) {
    const parsed = parseVideoUrl(url);
    if (!parsed) return "";
    const host = parsed.hostname.replace(/^www\./i, "");
    if (host === "youtu.be") return parsed.pathname.slice(1).split("/")[0];
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (parsed.pathname === "/watch") return parsed.searchParams.get("v") || "";
      const match = parsed.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/);
      if (match) return match[1];
    }
    return "";
  }

  function isDirectVideoUrl(url) {
    const parsed = parseVideoUrl(url);
    return Boolean(
      parsed && /\.(mp4|webm|ogv|ogg|mov|m4v)(?:$|[?#])/i.test(parsed.pathname + parsed.search)
    );
  }

  function videoFallbackLabel(url) {
    if (yandexPublicKey(url)) return "Открыть плеер Яндекс.Диска";
    if (driveFileId(url)) return "Открыть видео в Google Drive";
    return "Открыть видео в новой вкладке";
  }

  function videoSourceHint(url) {
    if (yandexPublicKey(url)) return "Видеообзор · Яндекс.Диск";
    if (driveFileId(url)) return "Видеообзор · Google Drive";
    if (youtubeVideoId(url)) return "Видеообзор · YouTube";
    return "Видеообзор товара";
  }

  function videoMetaTemplate(url) {
    return `
      <div class="video-player__meta">
        <span class="video-player__hint">${escapeHtml(videoSourceHint(url))}</span>
        <a class="video-player__fallback" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(videoFallbackLabel(url))} <svg class="icon" aria-hidden="true"><use href="#i-arrow"></use></svg></a>
      </div>`;
  }

  function videoToggleTemplate(item) {
    if (!item.videoUrl) return "";
    return `<button class="lot__video" type="button" data-video-toggle="${escapeHtml(item.id)}" aria-expanded="false" aria-controls="video-panel-${escapeHtml(item.id)}"><span aria-hidden="true">▶</span> Видеообзор <svg class="icon video-chevron" aria-hidden="true"><use href="#i-chevron"></use></svg></button>`;
  }

  function videoPanelTemplate(item) {
    if (!item.videoUrl) return "";
    return `
      <div class="video-collapse" id="video-panel-${escapeHtml(item.id)}" data-video-panel data-video-url="${escapeHtml(item.videoUrl)}" data-video-title="${escapeHtml(item.title || "Видеообзор товара")}" hidden>
        <div class="video-collapse__inner">
          <div class="video-player" data-video-body></div>
        </div>
      </div>`;
  }

  async function resolveVideoSource(url) {
    const publicKey = yandexPublicKey(url);
    if (publicKey) {
      const apiUrl = `${YANDEX_DISK_API}?public_key=${encodeURIComponent(publicKey)}`;
      const response = await fetchWithTimeout(
        apiUrl,
        { headers: { Accept: "application/json" } },
        12000
      );
      if (!response.ok) throw new Error(`Yandex Disk API HTTP ${response.status}`);
      const data = await response.json();
      if (!data || !data.file) throw new Error("Yandex Disk не вернул ссылку на видео");
      const isVideo = data.media_type === "video" || /^video\//i.test(data.mime_type || "");
      if (!isVideo) throw new Error("Ссылка Яндекс.Диска не является видео");
      return { type: "video", src: data.file, poster: data.preview || "" };
    }

    const driveId = driveFileId(url);
    if (driveId) {
      return {
        type: "iframe",
        src: `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview?autoplay=1`,
      };
    }

    const youtubeId = youtubeVideoId(url);
    if (youtubeId) {
      return {
        type: "iframe",
        src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0`,
      };
    }

    if (isDirectVideoUrl(url)) return { type: "video", src: url };
    throw new Error("Для этой ссылки нет встроенного плеера");
  }

  function videoToggleForPanel(panel) {
    return (
      $$("[data-video-toggle]").find(
        (button) => button.getAttribute("aria-controls") === panel.id
      ) || null
    );
  }

  function pauseVideoInPanel(panel) {
    $$("video", panel).forEach((video) => video.pause());
    const frames = $$("iframe", panel);
    if (!frames.length) return;

    // An iframe cannot be paused from the parent page, so remove it and
    // recreate the player on the next open.
    frames.forEach((frame) => frame.remove());
    panel.dataset.videoState = "";
    panel.dataset.videoToken = "";
    const body = $("[data-video-body]", panel);
    if (body) body.replaceChildren();
  }

  function renderVideoError(panel, message) {
    panel.dataset.videoState = "error";
    const body = $("[data-video-body]", panel);
    if (!body) return;
    body.innerHTML = `
      <div class="video-player__stage">
        <div class="video-player__state video-player__state--error">
          <span>${escapeHtml(message)}</span>
          <button class="video-player__retry" type="button" data-video-retry>Повторить</button>
        </div>
      </div>
      ${videoMetaTemplate(panel.dataset.videoUrl || "")}`;
  }

  function playVideoInPanel(panel) {
    const video = $("video", panel);
    if (!video) return;
    const toggle = videoToggleForPanel(panel);
    if (!toggle || toggle.getAttribute("aria-expanded") !== "true") return;

    if (video.ended) video.currentTime = 0;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === "function") {
      attempt.catch(() => {
        if (toggle.getAttribute("aria-expanded") !== "true") return;
        const hint = $(".video-player__hint", panel);
        if (hint) hint.textContent = "Нажмите ▶ на плеере, чтобы включить звук";
      });
    }
  }

  async function ensureVideoLoaded(panel, toggle) {
    const body = $("[data-video-body]", panel);
    if (!body) return;
    const url = panel.dataset.videoUrl || "";
    if (!url) {
      renderVideoError(panel, "Ссылка на видео не указана.");
      return;
    }
    if (panel.dataset.videoState === "loading") return;
    if (panel.dataset.videoState === "ready") {
      playVideoInPanel(panel);
      return;
    }

    const token = String(++videoLoadSeq);
    panel.dataset.videoToken = token;
    panel.dataset.videoState = "loading";
    body.innerHTML = `
      <div class="video-player__stage" data-video-stage>
        <div class="video-player__state">Загружаем видеообзор…</div>
      </div>
      ${videoMetaTemplate(url)}`;

    try {
      const source = await resolveVideoSource(url);
      if (panel.dataset.videoToken !== token) return;
      const stage = $("[data-video-stage]", body);
      if (!stage) return;
      stage.replaceChildren();

      if (source.type === "video") {
        const video = document.createElement("video");
        video.className = "video-player__media";
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = source.src;
        if (source.poster) video.poster = source.poster;
        video.setAttribute("aria-label", `Видеообзор: ${panel.dataset.videoTitle || "товар"}`);
        video.addEventListener("error", () => {
          if (panel.dataset.videoState !== "ready") return;
          renderVideoError(
            panel,
            "Плеер не смог воспроизвести это видео. Откройте его по кнопке ниже."
          );
        });
        stage.appendChild(video);
        panel.dataset.videoState = "ready";
        playVideoInPanel(panel);
      } else {
        const frame = document.createElement("iframe");
        frame.className = "video-player__media";
        frame.src = source.src;
        frame.title = `Видеообзор: ${panel.dataset.videoTitle || "товар"}`;
        frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
        frame.allowFullscreen = true;
        frame.loading = "lazy";
        stage.appendChild(frame);
        panel.dataset.videoState = "ready";
      }
    } catch (error) {
      if (panel.dataset.videoToken !== token) return;
      console.warn("Не удалось подготовить видеообзор:", error);
      renderVideoError(panel, "Не удалось загрузить видео. Откройте его по кнопке ниже.");
    }
  }

  function closeAllVideoPanels(exceptButton = null) {
    $$("[data-video-toggle]").forEach((button) => {
      if (button === exceptButton || button.getAttribute("aria-expanded") !== "true") return;
      const panel = document.getElementById(button.getAttribute("aria-controls") || "");
      if (panel) setVideoPanelOpen(button, panel, false);
    });
  }

  function setVideoPanelOpen(button, panel, open) {
    if (open) {
      closeAllVideoPanels(button);
      panel.hidden = false;
      panel.classList.remove("is-open");
      // Force a reflow so the grid-row transition replays on every open.
      void panel.offsetWidth;
      panel.classList.add("is-open");
      button.setAttribute("aria-expanded", "true");
      if (panel.dataset.videoUrl) ensureVideoLoaded(panel, button);
      return;
    }

    panel.classList.remove("is-open");
    button.setAttribute("aria-expanded", "false");
    pauseVideoInPanel(panel);
    if (reduceMotion.matches) {
      panel.hidden = true;
      return;
    }
    const closeToken = String(++videoCloseSeq);
    panel.dataset.closeToken = closeToken;
    window.setTimeout(() => {
      if (panel.dataset.closeToken === closeToken && button.getAttribute("aria-expanded") !== "true") {
        panel.hidden = true;
      }
    }, 340);
  }

  function toggleVideoPanel(button) {
    const panel = document.getElementById(button.getAttribute("aria-controls") || "");
    if (!panel) return;
    const isOpen = button.getAttribute("aria-expanded") === "true";
    setVideoPanelOpen(button, panel, !isOpen);
  }

  function resetProductModalVideo(url, title) {
    if (!productModalVideo) return;
    const panel = document.getElementById(productModalVideo.getAttribute("aria-controls") || "");
    if (!panel) return;
    if (productModalVideo.getAttribute("aria-expanded") === "true") {
      setVideoPanelOpen(productModalVideo, panel, false);
    }
    panel.classList.remove("is-open");
    panel.hidden = true;
    panel.dataset.videoState = "";
    panel.dataset.videoToken = "";
    panel.dataset.videoUrl = url || "";
    panel.dataset.videoTitle = title || "Видеообзор товара";
    const body = $("[data-video-body]", panel);
    if (body) body.replaceChildren();
    productModalVideo.hidden = !url;
  }

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-video-toggle]");
    if (toggle) {
      event.preventDefault();
      toggleVideoPanel(toggle);
      return;
    }
    const retry = event.target.closest("[data-video-retry]");
    if (!retry) return;
    const panel = retry.closest("[data-video-panel]");
    if (!panel) return;
    panel.dataset.videoState = "";
    panel.dataset.videoToken = "";
    ensureVideoLoaded(panel, videoToggleForPanel(panel));
  });

  function cardTemplate(item) {
    const title = item.title || `Позиция ${item.id}`;
    const priceText = itemPriceText(item);
    const condition = item.condition || "Новое";
    const badgeClass = condition === "Б/у" ? "lot__badge--used" : "lot__badge--new";
    const image = item.image || PLACEHOLDER_IMAGE;

    return `
      <article class="lot">
        <div class="lot__media">
          <button class="lot__media-btn" type="button" data-detail-open="${escapeHtml(item.id)}" aria-haspopup="dialog" aria-controls="product-modal" aria-label="Открыть фото и характеристики: ${escapeHtml(title)}">
            <img src="${escapeHtml(image)}" alt="${escapeHtml(title)}" loading="lazy" decoding="async">
          </button>
          <span class="lot__badge ${badgeClass}">${escapeHtml(condition)}</span>
        </div>
        <div class="lot__body">
          <div class="lot__meta">
            <span class="lot__code">АРТ. ${escapeHtml(item.oem || "—")}</span>
            <span class="lot__status"><span class="status-dot" aria-hidden="true"></span>В наличии</span>
          </div>
          <h3 class="lot__title"><button class="lot__title-btn" type="button" data-detail-open="${escapeHtml(item.id)}" aria-haspopup="dialog" aria-controls="product-modal">${escapeHtml(title)}</button></h3>
          <dl class="lot__specs">${cardSpecs(item)}</dl>
          <div class="lot__prices">
            <p class="lot__price-line"><span class="lot__price-label">Стоимость:</span> <strong class="lot__price-now">${escapeHtml(priceText)}</strong></p>
            <p class="lot__price-note">Возможна продажа перечислением с НДС!</p>
          </div>
          <div class="lot__actions">
            <button class="lot__cta" type="button" data-modal-open aria-haspopup="dialog" aria-controls="request-modal" data-product="${escapeHtml(title)}" data-code="АРТ. ${escapeHtml(item.oem || "—")}" data-price="${escapeHtml(priceText)}" data-modal-title="Запросить счёт / наличие">Запросить счёт / наличие <svg class="icon" aria-hidden="true"><use href="#i-arrow"></use></svg></button>
            ${videoToggleTemplate(item)}
          </div>
        </div>
        ${videoPanelTemplate(item)}
      </article>`;
  }

  function updateCategoryCounts() {
    const counts = { all: catalogState.items.length };
    catalogState.items.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    categoryChips.forEach((chip) => {
      const counter = $(".filter-chip__count", chip);
      const count = counts[chip.dataset.category];
      if (counter && typeof count === "number") counter.textContent = String(count);
    });
  }

  function setChipState(chips, key, value) {
    chips.forEach((chip) => {
      const active = chip.dataset[key] === value;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
  }

  function renderCatalog() {
    if (!catalogGrid) return;
    const items = filteredItems();
    const rendered = items.slice(0, Math.min(catalogState.visible, items.length));
    const remaining = items.length - rendered.length;

    catalogGrid.innerHTML = rendered.map(cardTemplate).join("");
    if (catalogStatus) catalogStatus.hidden = true;
    if (catalogEmpty) catalogEmpty.hidden = items.length > 0;
    if (catalogFound) {
      catalogFound.textContent = items.length
        ? `Показано ${rendered.length} из ${items.length} позиций`
        : "Найдено 0 позиций";
    }
    if (catalogMore) catalogMore.hidden = remaining <= 0;
    if (catalogMoreBtn) {
      catalogMoreBtn.textContent = `Показать ещё ${Math.min(PAGE_SIZE, remaining)} позиций`;
    }
    if (catalogSearchClear) catalogSearchClear.hidden = !catalogState.query;
  }

  async function loadCatalog() {
    if (!catalogGrid) return;
    if (catalogStatus) {
      catalogStatus.hidden = false;
      catalogStatus.textContent = "Загружаем каталог…";
    }
    try {
      const response = await fetchWithTimeout(CATALOG_URL, { cache: "no-store" }, 15000);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Неожиданный формат каталога");
      catalogState.items = data;
      data.forEach((item) => searchIndex.set(item.id, itemHaystack(item)));
      updateCategoryCounts();
      renderCatalog();
    } catch (error) {
      console.error("Не удалось загрузить каталог", error);
      if (catalogStatus) {
        catalogStatus.hidden = false;
        catalogStatus.textContent =
          "Не удалось загрузить каталог. Обновите страницу или позвоните: 8 800 550-85-35.";
      }
      if (catalogFound) catalogFound.textContent = "Каталог недоступен";
      if (catalogMore) catalogMore.hidden = true;
    }
  }

  if (catalogSearch) {
    catalogSearch.addEventListener("input", () => {
      catalogState.query = catalogSearch.value;
      catalogState.visible = PAGE_SIZE;
      renderCatalog();
    });
  }

  catalogSearchClear?.addEventListener("click", () => {
    catalogState.query = "";
    catalogState.visible = PAGE_SIZE;
    if (catalogSearch) {
      catalogSearch.value = "";
      catalogSearch.focus();
    }
    renderCatalog();
  });

  categoryChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      catalogState.category = chip.dataset.category || "all";
      catalogState.visible = PAGE_SIZE;
      setChipState(categoryChips, "category", catalogState.category);
      renderCatalog();
    });
  });

  conditionChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      catalogState.condition = chip.dataset.condition || "all";
      catalogState.visible = PAGE_SIZE;
      setChipState(conditionChips, "condition", catalogState.condition);
      renderCatalog();
    });
  });

  catalogMoreBtn?.addEventListener("click", () => {
    catalogState.visible += PAGE_SIZE;
    renderCatalog();
  });

  catalogAllBtn?.addEventListener("click", () => {
    catalogState.visible = filteredItems().length || PAGE_SIZE;
    renderCatalog();
  });

  catalogReset?.addEventListener("click", () => {
    catalogState.category = "all";
    catalogState.condition = "all";
    catalogState.query = "";
    catalogState.visible = PAGE_SIZE;
    if (catalogSearch) catalogSearch.value = "";
    setChipState(categoryChips, "category", "all");
    setChipState(conditionChips, "condition", "all");
    renderCatalog();
  });

  /* ----------------------------------------------------------------------
     Product detail modal + gallery
     ---------------------------------------------------------------------- */
  const productModalPanel = productModal ? $(".modal__panel", productModal) : null;
  const productModalTitle = $("#product-modal-title");
  const productModalClar = $("#product-modal-clar");
  const productModalNum = $("#product-modal-num");
  const productModalType = $("#product-modal-type");
  const productModalPrice = $("#product-modal-price");
  const productModalSpecs = $("#product-modal-specs");
  const productModalDescription = $("#product-modal-description");
  const productModalRequest = $("#product-modal-request");
  const productModalVideo = $("#product-modal-video");
  const productGalleryMain = $("#product-gallery-main");
  const productGalleryCounter = $("#product-gallery-counter");
  const productGalleryThumbs = $("#product-gallery-thumbs");
  const productGalleryPrev = $("[data-gallery-prev]", productModal || document);
  const productGalleryNext = $("[data-gallery-next]", productModal || document);
  const productGalleryNav = $$(".product-gallery__nav", productModal || document);

  let currentProduct = null;
  let galleryIndex = 0;
  let lastProductTrigger = null;

  function productImages(item) {
    const images = [];
    if (item.image) images.push(item.image);
    (item.gallery || []).forEach((source) => {
      if (source) images.push(source);
    });
    return images.length ? images : [PLACEHOLDER_IMAGE];
  }

  function renderProductGallery() {
    if (!currentProduct || !productGalleryMain) return;
    const images = currentProduct.galleryImages || [];
    if (!images.length) return;

    galleryIndex = (galleryIndex + images.length) % images.length;
    productGalleryMain.src = images[galleryIndex];
    productGalleryMain.alt = `${currentProduct.title} — фото ${galleryIndex + 1} из ${images.length}`;

    if (productGalleryCounter) {
      productGalleryCounter.textContent = `${galleryIndex + 1} / ${images.length}`;
    }

    productGalleryNav.forEach((button) => {
      button.hidden = images.length < 2;
    });

    if (productGalleryThumbs) {
      productGalleryThumbs.replaceChildren();
      productGalleryThumbs.hidden = images.length < 2;
      images.forEach((source, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "product-gallery__thumb";
        button.dataset.galleryIndex = String(index);
        button.setAttribute("aria-label", `Фото ${index + 1} из ${images.length}`);
        if (index === galleryIndex) button.setAttribute("aria-current", "true");

        const image = document.createElement("img");
        image.src = source;
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        button.appendChild(image);
        productGalleryThumbs.appendChild(button);
      });
    }
  }

  function openProductModal(id, trigger) {
    if (!productModal) return;
    const product = catalogState.items.find((item) => item.id === id);
    if (!product) return;

    currentProduct = { ...product, galleryImages: productImages(product) };
    galleryIndex = 0;
    lastProductTrigger = trigger || null;
    closeMenu();

    if (productModalTitle) productModalTitle.textContent = product.title;
    if (productModalClar) {
      const clar = [product.condition, product.manufacturer, [product.make, product.model].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(" · ");
      productModalClar.textContent = clar;
      productModalClar.hidden = !clar;
    }
    if (productModalNum) {
      const total = catalogState.items.length;
      productModalNum.textContent = `ЛОТ ${String(product.num || 0).padStart(2, "0")} / ${String(total).padStart(2, "0")} · АРТ. ${product.oem || "—"}`;
    }
    if (productModalType) productModalType.textContent = product.detailType || product.partKind || "ЗАПЧАСТЬ";
    if (productModalPrice) productModalPrice.textContent = itemPriceText(product);

    if (productModalSpecs) {
      productModalSpecs.replaceChildren();
      const rows = [
        ["Артикул OEM", product.oem],
        ["Производитель", product.manufacturer],
        ["Состояние", product.condition],
        ["Марка техники", product.make],
        ["Модель техники", product.model],
        ["Эко-класс", product.eco],
        ["Двигатель", [product.engineMake, product.engineModel].filter(Boolean).join(" ")],
        ["Вид запчасти", product.partKind],
        ["Тип детали", product.detailType],
      ];
      rows.forEach(([label, value]) => {
        if (!value) return;
        const row = document.createElement("div");
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = label;
        description.textContent = value;
        row.append(term, description);
        productModalSpecs.appendChild(row);
      });
    }

    if (productModalDescription) {
      productModalDescription.replaceChildren();
      const lines = String(product.description || "")
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (!lines.length) lines.push(product.title);
      lines.forEach((line) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = line;
        productModalDescription.appendChild(paragraph);
      });
    }

    resetProductModalVideo(product.videoUrl || "", product.title);

    if (productModalRequest) {
      productModalRequest.dataset.product = product.title;
      productModalRequest.dataset.code = `АРТ. ${product.oem || "—"}`;
      productModalRequest.dataset.price = itemPriceText(product);
      productModalRequest.dataset.modalTitle = "Запросить счёт / наличие";
    }

    renderProductGallery();
    if (!productModal.open) productModal.showModal();
    syncModalOpenState();
    if (productModalPanel) productModalPanel.scrollTop = 0;

    window.requestAnimationFrame(() => {
      if (productModalTitle) productModalTitle.focus({ preventScroll: true });
    });
  }

  function stepProductGallery(direction) {
    if (!currentProduct || (currentProduct.galleryImages || []).length < 2) return;
    galleryIndex =
      (galleryIndex + direction + currentProduct.galleryImages.length) %
      currentProduct.galleryImages.length;
    renderProductGallery();
  }

  if (productModal) {
    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-detail-open]");
      if (!trigger) return;
      event.preventDefault();
      openProductModal(trigger.dataset.detailOpen, trigger);
    });

    productGalleryPrev?.addEventListener("click", () => stepProductGallery(-1));
    productGalleryNext?.addEventListener("click", () => stepProductGallery(1));

    productGalleryThumbs?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-gallery-index]");
      if (!button) return;
      galleryIndex = Number(button.dataset.galleryIndex) || 0;
      renderProductGallery();
      window.requestAnimationFrame(() => {
        const activeThumb = productGalleryThumbs.querySelector('[aria-current="true"]');
        if (activeThumb) activeThumb.focus({ preventScroll: true });
      });
    });

    productModal.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepProductGallery(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepProductGallery(1);
      }
    });

    productModal.addEventListener("click", (event) => {
      if (event.target.closest("[data-product-close]")) {
        productModal.close();
        return;
      }
      if (event.target === productModal) {
        const rect = productModal.getBoundingClientRect();
        const outside =
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom;
        if (outside) productModal.close();
      }
    });

    productModal.addEventListener("close", () => {
      syncModalOpenState();
      resetProductModalVideo("", "");
      currentProduct = null;
    });

    productModalRequest?.addEventListener("click", () => {
      if (!currentProduct) return;
      const returnTrigger = lastProductTrigger;
      productModal.close();
      openRequestModal(productModalRequest, returnTrigger);
    });
  }

  /* ----------------------------------------------------------------------
     3-step selector
     ---------------------------------------------------------------------- */
  const calcForm = $("#calc-form");
  const calcSteps = $$(".calc-step", calcForm || document);
  const calcBack = $("#calc-back");
  const calcNext = $("#calc-next");
  const calcSubmit = $("#calc-submit");
  const calcStepLabel = $("#calc-step-label");
  const calcProgressBars = $$(".calc-progress span");
  const calcSuccess = $("#calc-success");
  const calcSuccessTitle = $("#calc-success-title");
  const calcRequestId = $("#calc-request-id");
  const calcSendNote = $("#calc-send-note");
  const calcTaskError = $("#calc-task-error");
  const calcModel = $("#calc-model");
  const calcModelError = $("#calc-model-error");
  const calcName = $("#calc-name");
  const calcNameError = $("#calc-name-error");
  const calcPhone = $("#calc-phone");
  const calcPhoneError = $("#calc-phone-error");
  const calcSubmitLabel = calcSubmit ? calcSubmit.innerHTML : "";

  let currentStep = 1;
  let calcSending = false;

  function clearCalcErrors() {
    if (calcTaskError) calcTaskError.hidden = true;
    clearFieldError(calcModel, calcModelError);
    clearFieldError(calcName, calcNameError);
    clearFieldError(calcPhone, calcPhoneError);
  }

  function focusStep(step) {
    if (!calcForm) return;
    if (step === 1) {
      const checked = calcForm.querySelector('input[name="task"]:checked');
      const first = checked || calcForm.querySelector('input[name="task"]');
      if (first) first.focus({ preventScroll: true });
    } else if (step === 2 && calcModel) {
      calcModel.focus({ preventScroll: true });
    } else if (step === 3 && calcName) {
      calcName.focus({ preventScroll: true });
    }
  }

  function setStep(step, focus = true) {
    if (!calcForm || !calcSteps.length) return;
    currentStep = step;
    clearCalcErrors();

    calcSteps.forEach((fieldset) => {
      const active = Number(fieldset.dataset.step) === step;
      fieldset.hidden = !active;
      fieldset.classList.remove("is-entering");
      if (active) {
        // Reflow lets the short slide-in replay when returning to a step.
        void fieldset.offsetWidth;
        fieldset.classList.add("is-entering");
      }
    });

    if (calcBack) calcBack.hidden = step === 1;
    if (calcNext) calcNext.hidden = step === 3;
    if (calcSubmit) calcSubmit.hidden = step !== 3;

    calcProgressBars.forEach((bar, index) => {
      const position = index + 1;
      bar.classList.toggle("is-done", position < step);
      bar.classList.toggle("is-active", position === step);
    });

    if (calcStepLabel) calcStepLabel.textContent = `ШАГ ${step} / 3`;
    if (focus) focusStep(step);
  }

  function validateCalcStep(step) {
    if (!calcForm) return false;

    if (step === 1) {
      const selected = calcForm.querySelector('input[name="task"]:checked');
      const valid = Boolean(selected);
      if (calcTaskError) calcTaskError.hidden = valid;
      if (!valid) {
        const first = calcForm.querySelector('input[name="task"]');
        if (first) first.focus({ preventScroll: true });
      }
      return valid;
    }

    if (step === 2) {
      const valid = calcModel.value.trim().length > 0;
      setFieldError(calcModel, calcModelError, !valid);
      if (!valid) calcModel.focus();
      return valid;
    }

    if (step === 3) {
      const nameValid = validateNameField(calcName, calcNameError);
      const phoneValid = validatePhoneField(calcPhone, calcPhoneError);
      if (!nameValid) {
        calcName.focus();
      } else if (!phoneValid) {
        calcPhone.focus();
      }
      return nameValid && phoneValid;
    }

    return false;
  }

  function handleCalcNext() {
    if (currentStep >= 3) return;
    if (!validateCalcStep(currentStep)) return;
    setStep(currentStep + 1, true);
  }

  function showCalcSuccess(id, result) {
    if (!calcForm || !calcSuccess) return;

    const note = deliveryNote(result, id);
    if (calcRequestId) calcRequestId.textContent = id;
    if (calcSendNote) {
      calcSendNote.textContent = note;
      calcSendNote.hidden = false;
    }

    calcForm.hidden = true;
    calcSuccess.hidden = false;
    if (calcStepLabel) calcStepLabel.textContent = "ЗАЯВКА ПРИНЯТА";
    calcProgressBars.forEach((bar) => {
      bar.classList.add("is-done");
      bar.classList.remove("is-active");
    });
    if (calcSuccessTitle) calcSuccessTitle.focus({ preventScroll: true });
    announce(note);
  }

  function resetCalculator(options = {}) {
    const { focus = true } = options;
    if (!calcForm || !calcSuccess) return;

    calcForm.reset();
    calcForm.hidden = false;
    calcSuccess.hidden = true;
    if (calcSendNote) {
      calcSendNote.hidden = true;
      calcSendNote.textContent = "";
    }
    if (calcSubmit) {
      calcSubmit.disabled = false;
      calcSubmit.innerHTML = calcSubmitLabel;
    }
    currentStep = 1;
    clearCalcErrors();
    setStep(1, { focus: false });
    if (focus) {
      const first = calcForm.querySelector('input[name="task"]');
      if (first) first.focus({ preventScroll: true });
    }
  }

  if (calcForm) {
    calcNext?.addEventListener("click", handleCalcNext);

    calcBack?.addEventListener("click", () => {
      if (currentStep > 1) setStep(currentStep - 1, true);
    });

    calcForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (currentStep < 3) {
        handleCalcNext();
        return;
      }
      if (calcSending) return;
      if (!validateCalcStep(3)) return;

      const id = makeRequestId();
      const taskInput = calcForm.querySelector('input[name="task"]:checked');
      const paymentInput = calcForm.querySelector('input[name="payment"]:checked');
      const fields = {
        "Тип заявки": "Заявка из калькулятора подбора (3 шага)",
        "Позиция и артикул": taskInput ? taskInput.value : "не выбрана",
        "Цена": "рассчитает менеджер",
        "Модель техники / VIN": calcModel ? calcModel.value.trim() || "не указана" : "не указана",
        "Форма оплаты": paymentInput ? paymentInput.value : "не указана",
        "Имя / Организация": calcName ? calcName.value.trim() : "",
        "Телефон": calcPhone ? calcPhone.value.trim() : "",
        "Номер заявки": id,
      };

      calcSending = true;
      if (calcSubmit) {
        calcSubmit.disabled = true;
        calcSubmit.textContent = "Отправляем…";
      }

      const result = await sendLeadToTelegram(fields);

      calcSending = false;
      if (calcSubmit) {
        calcSubmit.disabled = false;
        calcSubmit.innerHTML = calcSubmitLabel;
      }
      showCalcSuccess(id, result);
    });

    calcForm.addEventListener("change", (event) => {
      if (event.target.matches('input[name="task"]') && calcTaskError) {
        calcTaskError.hidden = true;
      }
    });

    if (calcModel) {
      calcModel.addEventListener("input", () => clearFieldError(calcModel, calcModelError));
      calcModel.addEventListener("blur", () => {
        if (calcModel.value.trim()) clearFieldError(calcModel, calcModelError);
      });
    }

    [
      [calcName, calcNameError],
      [calcPhone, calcPhoneError],
    ].forEach(([input, error]) => {
      if (!input) return;
      input.addEventListener("input", () => clearFieldError(input, error));
      input.addEventListener("blur", () => {
        if (!input.value.trim()) return;
        if (input === calcName) {
          validateNameField(calcName, calcNameError);
        } else {
          validatePhoneField(calcPhone, calcPhoneError);
        }
      });
    });

    $$("[data-calc-reset]").forEach((button) => {
      button.addEventListener("click", () => resetCalculator({ focus: true }));
    });

    // CTAs from the repair block preselect the relevant task in the selector.
    $$("[data-preset-task]").forEach((link) => {
      link.addEventListener("click", () => {
        const values = {
          repair: "Капитальный ремонт ДВС",
          cummins: "Замена Cummins на КамАЗ",
        };
        const targetValue = values[link.dataset.presetTask];
        if (!targetValue) return;

        if (!calcSuccess.hidden) resetCalculator({ focus: false });
        if (currentStep !== 1) setStep(1, { focus: false });

        const radio = $$('input[name="task"]', calcForm).find((input) => input.value === targetValue);
        if (radio) {
          radio.checked = true;
          radio.dispatchEvent(new Event("change", { bubbles: true }));
          window.setTimeout(
            () => radio.focus({ preventScroll: true }),
            reduceMotion.matches ? 0 : 450
          );
        }
      });
    });
  }

  /* ----------------------------------------------------------------------
     Boot: load the catalog (149 items from data/catalog.json)
     ---------------------------------------------------------------------- */
  loadCatalog();
})();
