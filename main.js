/* =========================================================
   SDBeauty Club — comportamiento global
   Requiere data.js cargado antes.
   ========================================================= */
(function () {
  "use strict";
  document.documentElement.classList.remove("no-js");

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const page = document.body.dataset.page || "";

  /* ---------- Helpers ---------- */
  const waLink = (msg) =>
    `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(msg || `Hola ${BUSINESS.name}, quiero agendar una cita.`)}`;
  const icon = (name, cls = "") =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</svg>`;
  const catById = (id) => CATEGORIES.find((c) => c.id === id);
  const serviceUrl = (s) => `servicio.html?s=${encodeURIComponent(s.slug)}`;
  const priceLabel = (s) => {
    if (s.packFrom) return s.packFrom;
    if (s.priceFrom) return `Desde $${s.priceFrom}`;
    if (s.prices && typeof s.prices[0].value === "number") return `Paquetes desde $${s.prices[0].value}`;
    if (s.prices) return `Desde $${Math.min(...s.prices.map((p) => parseInt(p.value, 10)))}`;
    return "";
  };

  const SOCIAL_SVG = {
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3c-.2.3-.9.9-.9 2.2s1 2.6 1.1 2.8c.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.3.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8V6.5c0-.7.5-1 1-1h2V2h-3c-2.8 0-4 2-4 4.3V8H8v3.5h2V22h4V11.5h2.7L17 8z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 3c.4 2.2 1.8 3.7 4 4v3.2a7.6 7.6 0 0 1-4-1.2v6.4a6 6 0 1 1-6-6h.6v3.3a2.8 2.8 0 1 0 2.2 2.7V3z"/></svg>'
  };
  const socialList = () => `
    <ul class="socials">
      <li><a href="${waLink()}" target="_blank" rel="noopener" aria-label="WhatsApp">${SOCIAL_SVG.whatsapp}</a></li>
      <li><a href="${BUSINESS.social.facebook}" target="_blank" rel="noopener" aria-label="Facebook">${SOCIAL_SVG.facebook}</a></li>
      <li><a href="${BUSINESS.social.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${SOCIAL_SVG.instagram}</a></li>
      <li><a href="${BUSINESS.social.tiktok}" target="_blank" rel="noopener" aria-label="TikTok">${SOCIAL_SVG.tiktok}</a></li>
    </ul>`;
  const ctaBtn = (msg, label = "Agendar cita", cls = "btn--primary") =>
    `<a class="btn ${cls}" href="${waLink(msg)}" target="_blank" rel="noopener">${SOCIAL_SVG.whatsapp}${label}</a>`;

  /* ---------- Header ---------- */
  function renderHeader() {
    const el = $("#site-header");
    if (!el) return;
    const links = [
      ["index", "index.html", "Inicio"],
      ["nosotros", "nosotros.html", "Nosotros"],
      ["servicios", "servicios.html", "Servicios"],
      ["contacto", "#contacto", "Contacto"]
    ];
    el.className = "site-header";
    el.innerHTML = `
      <div class="container site-header__inner">
        <a class="logo" href="index.html" aria-label="${BUSINESS.name} — inicio">
          <img src="img/logo.webp" alt="" width="52" height="52"><span>SD<b>Beauty</b> Club</span>
        </a>
        <button class="menu-toggle" aria-expanded="false" aria-controls="main-nav" aria-label="Abrir menú"><span></span><span></span><span></span></button>
        <nav class="nav" id="main-nav" aria-label="Principal">
          <ul class="nav__list">
            ${links.map(([id, href, label]) => `<li><a href="${href}"${(id === page || (id === "servicios" && page === "servicio")) ? ' aria-current="page"' : ""}>${label}</a></li>`).join("")}
          </ul>
          ${socialList()}
        </nav>
        <div class="nav-backdrop"></div>
      </div>`;

    const toggle = $(".menu-toggle", el), nav = $(".nav", el), backdrop = $(".nav-backdrop", el);
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", open);
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      nav.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      document.body.style.overflow = open ? "hidden" : "";
      if (open) $("a", nav).focus();
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    backdrop.addEventListener("click", () => setOpen(false));
    $$("a", nav).forEach((a) => a.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setOpen(false); toggle.focus(); }
    });

    const onScroll = () => el.classList.toggle("is-scrolled", window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    let resizeTimer;
    window.addEventListener("resize", () => {
      document.body.classList.add("is-resizing");
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => document.body.classList.remove("is-resizing"), 150);
    }, { passive: true });
  }

  /* ---------- Footer + WhatsApp flotante ---------- */
  function renderFooter() {
    const el = $("#site-footer");
    if (el) {
      el.className = "site-footer";
      el.innerHTML = `
        <div class="container">
          <p style="margin:0">© ${new Date().getFullYear()} ${BUSINESS.name}. Centro de estética integral en Quito.</p>
          <nav aria-label="Legal">
            <a href="servicios.html">Servicios</a>
            <a href="#" data-legal="privacidad">Política de privacidad</a>
            <a href="#" data-legal="terminos">Términos y condiciones</a>
          </nav>
        </div>`;
    }
    if (page !== "links") {
      const wa = document.createElement("a");
      wa.className = "wa-float";
      wa.href = waLink();
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.setAttribute("aria-label", "Escríbenos por WhatsApp");
      wa.innerHTML = SOCIAL_SVG.whatsapp;
      document.body.appendChild(wa);
    }
  }

  function renderLinksPage() {
    if (page !== "links") return;
    const setHref = (id, href) => { const el = $(id); if (el) el.href = href; };
    const setText = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    setHref("#bio-wa-cta", waLink(`Hola ${BUSINESS.name}, quiero agendar mi valoración gratuita`));
    setText("#bio-address", BUSINESS.address);
    setHref("#bio-maps", BUSINESS.mapsLink);
    setText("#bio-hours", BUSINESS.hours);
    setHref("#bio-ig", BUSINESS.social.instagram);
    setHref("#bio-wa", waLink());
    setHref("#bio-mail", `mailto:${BUSINESS.email}`);

    const gate = $("#bio-gate");
    const content = $("#bio-content");
    const form = $("#bio-gate-form");
    const skip = $("#bio-skip");
    if (!gate || !content || !form) return;

    const unlock = () => { gate.hidden = true; content.hidden = false; };
    const isUnlocked = localStorage.getItem("sdbeauty_bio_lead") === "1" || sessionStorage.getItem("sdbeauty_bio_skip") === "1";
    if (isUnlocked) {
      unlock();
    } else {
      gate.hidden = false;
      content.hidden = true;
    }

    if (skip) {
      skip.addEventListener("click", () => {
        sessionStorage.setItem("sdbeauty_bio_skip", "1");
        unlock();
      });
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const status = $("#bio-gate-status");
      const btn = $('button[type="submit"]', form);
      const d = Object.fromEntries(new FormData(form));
      if (d.website) return;

      const name = String(d.name || "").trim();
      const contact = String(d.contact || "").trim();
      const isEmail = contact.includes("@");
      const validContact = isEmail ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) : contact.replace(/\D/g, "").length >= 7;

      if (name.length < 2 || !validContact) {
        status.textContent = "Ingresa tu nombre y un WhatsApp o correo válido.";
        return;
      }

      status.textContent = "";
      btn.disabled = true;
      const lead = {
        name,
        phone: isEmail ? "Por correo" : contact.slice(0, 25),
        email: isEmail ? contact.slice(0, 150) : null,
        service: null,
        message: null,
        source: "links.html"
      };

      Promise.allSettled([saveLead(lead), sendLeadEmail(lead)]).then(() => {
        localStorage.setItem("sdbeauty_bio_lead", "1");
        btn.disabled = false;
        unlock();
      });
    });
  }

  /* ---------- Componentes reutilizables ---------- */
  function renderDifferentiators() {
    $$('[data-include="diff"]').forEach((el) => {
      el.innerHTML = `
        <div class="container center reveal">
          <span class="eyebrow">¿Por qué elegirnos?</span>
          <h2 class="title">Lo que nos diferencia</h2>
          <div class="diff-grid">
            ${DIFFERENTIATORS.map((d) => `<div class="diff">${icon(d.icon)}<h3>${d.title}</h3></div>`).join("")}
          </div>
        </div>`;
    });
  }

  function renderPromoStrip() {
    $$('[data-include="promo"]').forEach((el) => {
      el.innerHTML = `
        <div class="promo-strip">
          ${CATEGORIES.map((c) => `
            <a class="promo" href="servicios.html?c=${c.id}">
              <img src="${c.image}" alt="" loading="lazy">
              <h3>${c.name}</h3>
              <span class="btn">Conoce más</span>
            </a>`).join("")}
        </div>`;
    });
  }

  function renderContact() {
    $$('[data-include="contact"]').forEach((el) => {
      el.id = "contacto";
      el.className = "section contact";
      el.style.backgroundImage = "url('img/cabina.webp')";
      el.innerHTML = `
        <div class="container center reveal">
          <span class="eyebrow">Estamos para ti</span>
          <h2 class="title">Contacto</h2>
          <p class="lead" style="color:#d8c9bd">${BUSINESS.promo} Escríbenos y te ayudamos a elegir el tratamiento ideal para ti.</p>
          ${socialList()}
          <div class="contact-cols">
            <div class="contact-col">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>
              <h3>Teléfono</h3>
              <a href="tel:+${BUSINESS.whatsapp}">${BUSINESS.phoneDisplay}</a>
            </div>
            <div class="contact-col">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
              <h3>Dirección</h3>
              <a href="${BUSINESS.mapsLink}" target="_blank" rel="noopener">${esc(BUSINESS.address)}</a>
            </div>
            <div class="contact-col">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>
              <h3>Correo</h3>
              <a href="mailto:${BUSINESS.email}">${esc(BUSINESS.email)}</a>
            </div>
          </div>
          <div class="contact-extra">
            <iframe class="map" src="${BUSINESS.mapsEmbed}" title="Ubicación de ${BUSINESS.name} en Google Maps" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
            <div class="hours">
              <h3>Horario de atención</h3>
              <p style="margin:0">${BUSINESS.hours}</p>
              <p style="margin:0;color:#d8c9bd;font-size:var(--fs-sm)">Atención con cita previa.</p>
              <div>${ctaBtn("", "Agendar cita", "btn--gold")}</div>
            </div>
          </div>
        </div>`;
    });
  }

  /* CTA genéricos: <a data-cta="mensaje opcional"> */
  function wireCtas() {
    $$("[data-cta]").forEach((a) => {
      a.href = waLink(a.dataset.cta);
      a.target = "_blank";
      a.rel = "noopener";
      if (!a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", SOCIAL_SVG.whatsapp);
    });
    $$("[data-bind]").forEach((el) => {
      const val = el.dataset.bind.split(".").reduce((o, k) => (o ? o[k] : ""), BUSINESS);
      if (val) el.textContent = val;
    });
  }

  /* ---------- Acordeón genérico ---------- */
  function accordionItem(id, title, body, open = false) {
    return `
      <div class="accordion__item${open ? " is-open" : ""}">
        <h3 style="margin:0">
          <button class="accordion__btn" aria-expanded="${open}" aria-controls="${id}" id="${id}-btn">
            <span>${title}</span><span class="accordion__icon" aria-hidden="true">${open ? "–" : "+"}</span>
          </button>
        </h3>
        <div class="accordion__panel" id="${id}" role="region" aria-labelledby="${id}-btn"><div>${body}</div></div>
      </div>`;
  }
  function wireAccordions() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".accordion__btn");
      if (!btn) return;
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", open);
      btn.closest(".accordion__item").classList.toggle("is-open", open);
      $(".accordion__icon", btn).textContent = open ? "–" : "+";
    });
  }

  /* ---------- Inicio ---------- */
  function renderHome() {
    const acc = $("#cat-accordion");
    if (acc) {
      acc.innerHTML = CATEGORIES.map((c, i) =>
        accordionItem(`acc-${c.id}`, c.name,
          `<ul>${SERVICES.filter((s) => s.category === c.id).map((s) => `<li><a href="${serviceUrl(s)}">${s.name}</a></li>`).join("")}</ul>`,
          i === 0)).join("");
    }
    const faq = $("#faq");
    if (faq) faq.innerHTML = FAQS.map((f, i) => accordionItem(`faq-${i}`, f.q, `<p>${f.a}</p>`)).join("");

    const t = $("#testimonials");
    if (t) {
      const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
      t.innerHTML = TESTIMONIALS.map((q) => `
        <blockquote class="quote reveal">
          <div class="quote__stars" role="img" aria-label="5 de 5 estrellas">${star.repeat(5)}</div>
          <p>“${q.text}”</p>
          <footer>${q.name}<span>${q.service}</span></footer>
        </blockquote>`).join("");
    }

    const sp = $("#specialist");
    if (sp) {
      const s = BUSINESS.specialist;
      $(".specialist__name", sp).textContent = s.name;
      $(".specialist__role", sp).textContent = s.title;
      $(".specialist__bio", sp).textContent = s.bio;
      const img = $(".blob-img", sp);
      img.src = s.photo;
      img.alt = `${s.name}, ${s.title}`;
      img.addEventListener("error", () => img.replaceWith(Object.assign(document.createElement("div"), { className: "avatar-fallback" })));
    }
  }

  /* ---------- Catálogo ---------- */
  function cardHtml(s) {
    return `
      <article class="card">
        <span class="card__icon">${icon(s.icon)}</span>
        <h3>${s.name}</h3>
        <p>${s.shortDesc}</p>
        ${priceLabel(s) ? `<span class="card__price">${priceLabel(s)}</span>` : ""}
        <a class="btn btn--outline" href="${serviceUrl(s)}" aria-label="Conoce más sobre ${esc(s.name)}">Conoce más</a>
      </article>`;
  }

  function renderCatalog() {
    const root = $("#catalog");
    if (!root) return;
    const chips = $("#chips"), search = $("#search");
    const params = new URLSearchParams(location.search);
    let active = catById(params.get("c")) ? params.get("c") : "all";

    chips.innerHTML = [["all", "Todos"], ...CATEGORIES.map((c) => [c.id, c.short])]
      .map(([id, label]) => `<button class="chip" data-cat="${id}" aria-pressed="${id === active}">${label}</button>`).join("");

    const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

    function draw() {
      const q = norm(search.value.trim());
      const cats = CATEGORIES.filter((c) => active === "all" || c.id === active);
      let html = "", total = 0;
      cats.forEach((c) => {
        const list = SERVICES.filter((s) => s.category === c.id &&
          (!q || norm(`${s.name} ${s.shortDesc} ${s.benefits.join(" ")}`).includes(q)));
        if (!list.length) return;
        total += list.length;
        html += `
          <section class="cat-block" id="${c.id}" aria-labelledby="h-${c.id}">
            <h2 id="h-${c.id}">${c.name}</h2>
            <p class="lead">${c.intro}</p>
            <div class="cat-layout">
              <div class="card-grid">${list.map(cardHtml).join("")}</div>
              <div class="cat-photo"><img src="${c.image}" alt="${c.name} en ${BUSINESS.name}" loading="lazy"></div>
            </div>
          </section>`;
      });
      root.innerHTML = total ? html :
        `<div class="empty"><p>No encontramos tratamientos con “${esc(search.value)}”.</p>${ctaBtn(`Hola, busco un tratamiento para: ${search.value}`, "Pregúntanos por WhatsApp")}</div>`;
      $("#results-count").textContent = `${total} tratamiento${total === 1 ? "" : "s"}`;
    }

    chips.addEventListener("click", (e) => {
      const b = e.target.closest(".chip");
      if (!b) return;
      active = b.dataset.cat;
      $$(".chip", chips).forEach((c) => c.setAttribute("aria-pressed", c === b));
      const url = new URL(location.href);
      active === "all" ? url.searchParams.delete("c") : url.searchParams.set("c", active);
      history.replaceState(null, "", url);
      draw();
    });
    search.addEventListener("input", draw);
    draw();
  }

  /* ---------- Detalle ---------- */
  function renderDetail() {
    const root = $("#detail");
    if (!root) return;
    const slug = new URLSearchParams(location.search).get("s") ||
      location.pathname.split("/servicio/")[1]?.replace(/\/$/, "");
    const s = SERVICES.find((x) => x.slug === slug);

    if (!s) {
      document.title = `Tratamiento no encontrado | ${BUSINESS.name}`;
      $("#hero-title").textContent = "Servicios";
      root.innerHTML = `
        <div class="empty">
          <h1 class="title">No encontramos ese tratamiento</h1>
          <p>Puede que el enlace haya cambiado. Revisa nuestro catálogo completo o escríbenos.</p>
          <div class="btn-row" style="justify-content:center"><a class="btn btn--primary" href="servicios.html">Ver todos los servicios</a>${ctaBtn("", "Escríbenos", "btn--outline")}</div>
        </div>`;
      return;
    }

    const c = catById(s.category);
    const msg = `Hola, quiero agendar una cita para ${s.name}`;
    const desc = `${s.name} en Quito: ${s.shortDesc} Valoración gratuita en ${BUSINESS.name}.`;
    document.title = `${s.name} en Quito | ${BUSINESS.name}`;
    $('meta[name="description"]').setAttribute("content", desc);
    $$('meta[property="og:title"], meta[name="twitter:title"]').forEach((m) => m.setAttribute("content", document.title));
    $$('meta[property="og:description"], meta[name="twitter:description"]').forEach((m) => m.setAttribute("content", desc));
    $("#hero-title").textContent = c.name;
    $(".page-hero").style.backgroundImage = `url('${c.image}')`;
    const heroFig = $(".page-hero__figure img");
    if (heroFig) heroFig.src = s.image;

    const media = s.beforeAfter
      ? `<div class="ba" style="--pos:50%">
           <img src="${s.beforeAfter.before}" alt="Antes del tratamiento ${esc(s.name)}">
           <img class="ba__after" src="${s.beforeAfter.after}" alt="Después del tratamiento ${esc(s.name)}">
           <span class="ba__tag ba__tag--before">Antes</span><span class="ba__tag ba__tag--after">Después</span>
           <span class="ba__line" aria-hidden="true"></span>
           <button class="ba__handle" role="slider" aria-label="Comparar antes y después" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-valuetext="50 %">
             <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 6l-6 6 6 6zM15 6l6 6-6 6z"/></svg>
           </button>
         </div>
         <p class="ba-caption">Arrastra o usa las flechas del teclado. Resultados reales; pueden variar en cada persona.</p>`
      : `<div class="single-img"><img src="${s.image}" alt="${esc(s.name)} en ${BUSINESS.name}, Quito"></div>`;

    const meta = [
      s.duration && `<span>${icon("sun")}Duración: ${s.duration}</span>`,
      s.sessions && `<span>${icon("star")}${s.sessions}</span>`,
      s.priceFrom && `<span>${icon("heart")}Desde $${s.priceFrom}</span>`
    ].filter(Boolean).join("");

    const prices = s.prices ? `
      <h2>Precios</h2>
      <table class="price-table">
        <thead><tr><th scope="col">${c.id === "laser" ? "Zona" : "Paquete"}</th><th scope="col">${c.id === "laser" ? "1 sesión / 6 sesiones" : "Precio"}</th></tr></thead>
        <tbody>${s.prices.map((p) => `<tr><td>${p.label}</td><td>${typeof p.value === "number" ? `$${p.value}` : p.value.includes("/") ? `$${p.value.replace(" / ", " / $")}` : p.value}</td></tr>`).join("")}</tbody>
      </table>` : "";

    root.innerHTML = `
      <div class="detail">
        <div class="detail__media reveal">${media}</div>
        <div class="reveal">
          <span class="eyebrow">${c.name}</span>
          <h1>${s.name}</h1>
          <p class="lead">${s.shortDesc}</p>
          ${meta ? `<div class="meta">${meta}</div>` : ""}
          <h2>Beneficios</h2>
          <ul class="check-list">${s.benefits.map((b) => `<li>${b}</li>`).join("")}</ul>
          <h2>Incluye</h2>
          <ol class="steps">${s.includes.map((b) => `<li>${b}</li>`).join("")}</ol>
          ${prices}
          ${s.note ? `<p class="note">${s.note}</p>` : ""}
          <p class="note">${BUSINESS.promo}</p>
          <div class="btn-row" style="margin-top:24px">${ctaBtn(msg)}<a class="btn btn--outline" href="servicios.html?c=${c.id}">Ver más de ${c.short.toLowerCase()}</a></div>
        </div>
      </div>`;

    // JSON-LD Service
    addJsonLd({
      "@context": "https://schema.org",
      "@type": "Service",
      name: s.name,
      description: s.shortDesc,
      serviceType: c.name,
      areaServed: { "@type": "City", name: "Quito" },
      provider: { "@type": "BeautySalon", name: BUSINESS.name, telephone: `+${BUSINESS.whatsapp}`, url: BUSINESS.url },
      ...(s.priceFrom && { offers: { "@type": "Offer", price: s.priceFrom, priceCurrency: "USD" } })
    });

    const ba = $(".ba", root);
    if (ba) initBeforeAfter(ba);
  }

  /* ---------- Slider antes/después (mouse, touch, teclado) ---------- */
  function initBeforeAfter(el) {
    const handle = $(".ba__handle", el);
    let pos = 50, dragging = false;
    const set = (p) => {
      pos = Math.max(0, Math.min(100, p));
      el.style.setProperty("--pos", pos + "%");
      handle.setAttribute("aria-valuenow", Math.round(pos));
      handle.setAttribute("aria-valuetext", `${Math.round(pos)} %`);
    };
    const fromEvent = (e) => {
      const r = el.getBoundingClientRect();
      set(((e.clientX - r.left) / r.width) * 100);
    };
    el.addEventListener("pointerdown", (e) => { dragging = true; el.setPointerCapture(e.pointerId); fromEvent(e); handle.focus({ preventScroll: true }); });
    el.addEventListener("pointermove", (e) => dragging && fromEvent(e));
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => (dragging = false)));
    handle.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 2;
      const map = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step };
      if (e.key in map) { e.preventDefault(); set(pos + map[e.key]); }
      if (e.key === "Home") { e.preventDefault(); set(0); }
      if (e.key === "End") { e.preventDefault(); set(100); }
    });
  }

  /* ---------- SEO: JSON-LD del negocio ---------- */
  function addJsonLd(obj) {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  }
  function businessJsonLd() {
    addJsonLd({
      "@context": "https://schema.org",
      "@type": "BeautySalon",
      name: BUSINESS.name,
      slogan: BUSINESS.tagline,
      url: BUSINESS.url,
      image: `${BUSINESS.url}/img/hero.webp`,
      logo: `${BUSINESS.url}/img/logo.webp`,
      telephone: `+${BUSINESS.whatsapp}`,
      email: BUSINESS.email,
      priceRange: "$$",
      address: { "@type": "PostalAddress", streetAddress: BUSINESS.address, addressLocality: "Quito", addressRegion: "Pichincha", addressCountry: "EC" },
      openingHours: BUSINESS.hoursSchema,
      sameAs: Object.values(BUSINESS.social)
    });
  }

  /* ---------- Aparición al hacer scroll ---------- */
  function reveal() {
    const els = $$(".reveal");
    if (!("IntersectionObserver" in window)) return els.forEach((e) => e.classList.add("is-visible"));
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- Formulario "Agenda tu valoración" ---------- */
  function renderLeadForm() {
    const preset = SERVICES.find((x) => x.slug === new URLSearchParams(location.search).get("s"));
    const options = CATEGORIES.map((c) => `
            <optgroup label="${esc(c.name)}">
              ${SERVICES.filter((s) => s.category === c.id).map((s) => `<option${s === preset ? " selected" : ""}>${esc(s.name)}</option>`).join("")}
            </optgroup>`).join("");

    $$('[data-include="lead"]').forEach((el) => {
      el.id = "agendar";
      el.className = "section";
      el.innerHTML = `
        <div class="container lead-wrap">
          <div class="reveal">
            <span class="eyebrow">Sin compromiso</span>
            <h2 class="title">Agenda tu valoración gratuita</h2>
            <p class="lead">Déjanos tus datos y te escribimos por WhatsApp para coordinar tu cita. Te ayudamos a elegir el tratamiento ideal para tu piel o tu objetivo.</p>
            <ul class="check-list">
              <li>Valoración sin costo</li>
              <li>Plan personalizado según tu caso</li>
              <li>Atención por WhatsApp o en nuestro local</li>
            </ul>
          </div>
          <form class="lead-form reveal" novalidate>
            <div class="lead-form__grid">
              <label class="field">Nombre
                <input name="name" required minlength="2" maxlength="120" autocomplete="name" placeholder="Tu nombre">
              </label>
              <label class="field">WhatsApp
                <input name="phone" type="tel" required maxlength="25" inputmode="tel" autocomplete="tel" placeholder="099 123 4567">
              </label>
              <label class="field full">Tratamiento de interés
                <select name="service">
                  <option value="">Aún no lo sé, quiero asesoría</option>
                  ${options}
                </select>
              </label>
              <label class="field full">Cuéntanos más (opcional)
                <textarea name="message" rows="3" maxlength="500" placeholder="Ej. Tengo manchas en la frente desde hace un año"></textarea>
              </label>
            </div>
            <div class="hp" aria-hidden="true">
              <label>No llenar este campo <input name="website" tabindex="-1" autocomplete="off"></label>
            </div>
            <button class="btn btn--primary" type="submit">Quiero mi valoración gratuita</button>
            <p class="lead-form__status" role="status" aria-live="polite"></p>
            <p class="lead-form__hint">Usamos tus datos únicamente para coordinar tu atención.</p>
          </form>
        </div>`;
    });
  }

  async function saveLead(lead) {
    if (!SUPABASE_READY) return false;
    const res = await fetch(`${SUPABASE.url}/rest/v1/leads`, {
      method: "POST",
      headers: {
        apikey: SUPABASE.anonKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(lead)
    });
    return res.ok;
  }

  async function sendLeadEmail(lead) {
    if (!BUSINESS.email) return false;
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(BUSINESS.email)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: `Nueva valoración web — ${lead.name}`,
        _template: "table",
        Nombre: lead.name,
        WhatsApp: lead.phone,
        Tratamiento: lead.service || "Asesoría / Valoración general",
        Consulta: lead.message || "Sin detalle adicional",
        Origen: lead.source
      })
    });
    return res.ok;
  }

  function wireLeadForms() {
    $$(".lead-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const status = $(".lead-form__status", form);
        const btn = $('button[type="submit"]', form);
        const d = Object.fromEntries(new FormData(form));
        if (d.website) return; // trampa para bots

        const name = d.name.trim();
        const phone = d.phone.trim();
        if (name.length < 2 || phone.replace(/\D/g, "").length < 7) {
          status.textContent = "Revisa tu nombre y tu número de WhatsApp.";
          return;
        }
        const lead = {
          name,
          phone,
          service: d.service || null,
          message: d.message.trim() || null,
          source: location.pathname.split("/").pop() || "index.html"
        };

        // WhatsApp se abre en el mismo clic: si lo abrimos después del await, el navegador lo bloquea.
        const lines = [
          `Hola ${BUSINESS.name} ✨, quiero agendar una valoración gratuita:`,
          "",
          `• *Nombre:* ${name}`,
          `• *WhatsApp:* ${phone}`,
          `• *Tratamiento:* ${lead.service || "Asesoría / Valoración general"}`
        ];
        if (lead.message) lines.push(`• *Consulta:* ${lead.message}`);
        window.open(waLink(lines.join("\n")), "_blank", "noopener");

        btn.disabled = true;
        Promise.allSettled([saveLead(lead), sendLeadEmail(lead)])
          .then(() => {
            status.textContent = "¡Listo! Se abrió WhatsApp y enviamos tu solicitud al equipo.";
            form.reset();
            btn.disabled = false;
          });
      });
    });
  }

  /* ---------- Init ---------- */
  renderHeader();
  renderDifferentiators();
  renderPromoStrip();
  renderContact();
  renderHome();
  renderCatalog();
  renderDetail();
  renderLinksPage();
  renderFooter();
  wireCtas();
  wireAccordions();
  renderLeadForm();
  wireLeadForms();
  businessJsonLd();
  reveal();

  $$("[data-legal]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    alert("Página legal en preparación. Escríbenos si tienes dudas sobre el tratamiento de tus datos.");
  }));
})();
