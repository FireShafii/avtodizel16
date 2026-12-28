/* ==========================================================================
   АВТО ДИЗЕЛЬ — interactions
   - mobile navigation + active section highlighting
   - product / general request modal (prefilled from any CTA)
   - product detail modal with photo gallery and full specifications
   - 3-step B2B selector with inline validation
   - clean request confirmation with a generated request ID
   ========================================================================== */

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopQuery = window.matchMedia("(min-width: 1260px)");

  const liveRegion = $("#live-region");

  function announce(message) {
    if (!liveRegion) return;
    liveRegion.textContent = "";
    window.setTimeout(() => {
      liveRegion.textContent = message;
    }, 40);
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
     Shared helpers: dates, request IDs, validation, text builders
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

  /* ----------------------------------------------------------------------
     Product / general request modal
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
  const modalComment = $("#modal-comment");
  const modalRequestId = $("#modal-request-id");
  const modalSuccessTitle = $("#modal-success-title");

  let lastModalTrigger = null;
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

  function showModalFormView() {
    if (!modalFormView || !modalSuccessView) return;
    modalFormView.hidden = false;
    modalSuccessView.hidden = true;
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
    clearModalErrors();
    modalFormView.hidden = false;
    modalSuccessView.hidden = true;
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
      modalForm.addEventListener("submit", (event) => {
        event.preventDefault();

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
        if (modalRequestId) modalRequestId.textContent = id;

        modalFormView.hidden = true;
        modalSuccessView.hidden = false;
        if (modalPanel) modalPanel.scrollTop = 0;
        if (modalSuccessTitle) modalSuccessTitle.focus({ preventScroll: true });
        announce(`Заявка ${id} принята. Инженер-менеджер подтвердит наличие и направит счёт в течение 15 минут.`);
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
     Product detail modal + gallery
     ---------------------------------------------------------------------- */
  const productsDataElement = $("#products-data");
  let products = [];
  try {
    products = JSON.parse(productsDataElement?.textContent || "[]");
  } catch (error) {
    console.error("Не удалось прочитать данные товаров", error);
  }

  const productModalPanel = productModal ? $(".modal__panel", productModal) : null;
  const productModalTitle = $("#product-modal-title");
  const productModalClar = $("#product-modal-clar");
  const productModalNum = $("#product-modal-num");
  const productModalType = $("#product-modal-type");
  const productModalPrice = $("#product-modal-price");
  const productModalSpecs = $("#product-modal-specs");
  const productModalAppl = $("#product-modal-appl");
  const productModalSource = $("#product-modal-source");
  const productModalRequest = $("#product-modal-request");
  const productGalleryMain = $("#product-gallery-main");
  const productGalleryCounter = $("#product-gallery-counter");
  const productGalleryThumbs = $("#product-gallery-thumbs");
  const productGalleryPrev = $("[data-gallery-prev]", productModal || document);
  const productGalleryNext = $("[data-gallery-next]", productModal || document);

  let currentProduct = null;
  let galleryIndex = 0;
  let lastProductTrigger = null;

  function renderProductGallery() {
    if (!currentProduct || !productGalleryMain) return;
    const images = currentProduct.images || [];
    if (!images.length) return;

    galleryIndex = (galleryIndex + images.length) % images.length;
    productGalleryMain.src = images[galleryIndex];
    productGalleryMain.alt = `${currentProduct.alt} — фото ${galleryIndex + 1} из ${images.length}`;

    if (productGalleryCounter) {
      productGalleryCounter.textContent = `${galleryIndex + 1} / ${images.length}`;
    }

    if (productGalleryThumbs) {
      productGalleryThumbs.replaceChildren();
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
    const product = products.find((item) => item.id === id);
    if (!product) return;

    currentProduct = product;
    galleryIndex = 0;
    lastProductTrigger = trigger || null;
    closeMenu();

    if (productModalTitle) productModalTitle.textContent = product.title;
    if (productModalClar) {
      productModalClar.textContent = product.clarification
        ? `(${product.clarification})`
        : "";
      productModalClar.hidden = !product.clarification;
    }
    if (productModalNum) {
      productModalNum.textContent = `ЛОТ ${product.num} / ${String(products.length).padStart(2, "0")}`;
    }
    if (productModalType) productModalType.textContent = product.type;
    if (productModalPrice) productModalPrice.textContent = product.price;
    if (productModalAppl) productModalAppl.textContent = product.applicability;

    if (productModalSpecs) {
      productModalSpecs.replaceChildren();
      const rows = [
        ["Артикул", product.article],
        ["Производитель", product.manufacturer],
        ["Вес, кг", product.weight],
        ["Длина, мм", product.length],
        ["Ширина, мм", product.width],
        ["Высота, мм", product.height],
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

    if (productModalSource) {
      productModalSource.href = product.source;
      productModalSource.title = `Опубликовано в MAX ${product.date}`;
    }

    if (productModalRequest) {
      productModalRequest.dataset.product =
        product.title + (product.clarification ? ` (${product.clarification})` : "");
      productModalRequest.dataset.code = `АРТ. ${product.article}`;
      productModalRequest.dataset.price = product.price;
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
    if (!currentProduct || !currentProduct.images?.length) return;
    galleryIndex = (galleryIndex + direction + currentProduct.images.length) % currentProduct.images.length;
    renderProductGallery();
  }

  if (productModal) {
    $$("[data-detail-open]").forEach((trigger) => {
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-controls", "product-modal");
      trigger.addEventListener("click", (event) => {
        event.preventDefault();
        openProductModal(trigger.dataset.detailOpen, trigger);
      });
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
  const calcTaskError = $("#calc-task-error");
  const calcModel = $("#calc-model");
  const calcModelError = $("#calc-model-error");
  const calcName = $("#calc-name");
  const calcNameError = $("#calc-name-error");
  const calcPhone = $("#calc-phone");
  const calcPhoneError = $("#calc-phone-error");

  let currentStep = 1;

  function clearCalcErrors() {
    if (calcTaskError) calcTaskError.hidden = true;
    clearFieldError(calcModel, calcModelError);
    clearFieldError(calcName, calcNameError);
    clearFieldError(calcPhone, calcPhoneError);
  }

  function focusStep(step) {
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

  function showCalcSuccess() {
    if (!calcForm || !calcSuccess) return;

    const id = makeRequestId();
    if (calcRequestId) calcRequestId.textContent = id;

    calcForm.hidden = true;
    calcSuccess.hidden = false;
    if (calcStepLabel) calcStepLabel.textContent = "ЗАЯВКА ПРИНЯТА";
    calcProgressBars.forEach((bar) => {
      bar.classList.add("is-done");
      bar.classList.remove("is-active");
    });
    if (calcSuccessTitle) calcSuccessTitle.focus({ preventScroll: true });
    announce(`Заявка ${id} принята. Инженер-менеджер подтвердит наличие и направит счёт в течение 15 минут.`);
  }

  function resetCalculator(options = {}) {
    const { focus = true } = options;
    if (!calcForm || !calcSuccess) return;

    calcForm.reset();
    calcForm.hidden = false;
    calcSuccess.hidden = true;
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

    calcForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (currentStep < 3) {
        handleCalcNext();
        return;
      }
      if (!validateCalcStep(3)) return;
      showCalcSuccess();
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
})();
