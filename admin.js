/* =========================================================
   SDBeauty Club — panel de recepción, agenda, cobros y bitácora
   Requiere data.js. Usa Supabase Auth + REST con RLS (ver supabase.sql).
   La sesión se mantiene en sessionStorage al recargar y se borra al salir.
   ========================================================= */
(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => `$${Number(n || 0).toFixed(2)}`;

  const STATUSES = [
    ["nuevo", "Nuevo"],
    ["contactado", "Contactado"],
    ["agendado", "Agendado"],
    ["atendido", "Atendido"],
    ["no_asistio", "No asistió"],
    ["cancelado", "Cancelado"]
  ];
  const KIND_LABELS = { abono: "Abono", pago_total: "Pago total", sesion: "Por sesión", saldo: "Liquidación saldo" };
  const METHOD_LABELS = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta" };
  const LOG_LABELS = { valoracion: "Valoración", sesion: "Sesión", seguimiento: "Seguimiento", nota: "Nota" };
  const PROD_CATS = { skincare: "Skincare", corporal: "Corporal", cabina: "Insumo de cabina", otro: "Otro" };

  const fmtDate = (iso, opts) => (iso ? new Date(iso).toLocaleString("es-EC", opts) : "");
  const forService = (l) => (l.service ? ` de ${l.service}` : "");

  const TEMPLATES = {
    primer: {
      label: "Primer contacto",
      text: (l) => `Hola ${l.name}, gracias por escribirle a ${BUSINESS.name}. ¿Qué día y hora te quedan mejor para tu valoración gratuita?`
    },
    confirmar: {
      label: "Confirmar cita",
      text: (l) => `Hola ${l.name}, te escribimos de ${BUSINESS.name} para confirmar tu cita${forService(l)}. ¿Te funciona ese horario?`
    },
    recordatorio: {
      label: "Recordatorio",
      text: (l) => {
        const when = l.appointment_at ? ` el ${fmtDate(l.appointment_at, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}` : "";
        return `Hola ${l.name}, te recordamos tu cita${forService(l)}${when}. Te esperamos en ${BUSINESS.address}. ¡Hasta pronto!`;
      }
    },
    seguimiento: {
      label: "Seguimiento",
      text: (l) => `Hola ${l.name}, ¿cómo te sentiste después de tu tratamiento${forService(l)}? Recuerda usar protector solar a diario. Si tienes dudas, escríbenos.`
    }
  };

  const defaultTemplate = (status) => ({ contactado: "confirmar", agendado: "recordatorio", atendido: "seguimiento" })[status] || "primer";
  const waHref = (lead, key) => `https://wa.me/${waNumber(lead.phone)}?text=${encodeURIComponent(TEMPLATES[key].text(lead))}`;

  const toLocalInput = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  let token = null;
  let leads = [];
  let treatments = [];
  let payments = [];
  let logs = [];
  let products = [];
  let productSales = [];
  let activeLeadId = null;
  let agendaFilter = "all";
  let clientFilter = "all";
  let invFilter = "all";
  let leadsRange = "month";
  let leadsSource = "all";
  const localDateKey = (d = new Date()) => {
    const dt = new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  };
  let calDateStr = localDateKey();

  const initials = (name) => String(name || "SD").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "SD";
  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function setupCombo(rootSel, { getItems, onSelect, required = false } = {}) {
    const root = $(rootSel);
    const input = $(".combo__input", root);
    const hidden = $('input[type="hidden"]', root);
    const menu = $(".combo__menu", root);

    const drawMenu = (q = "") => {
      const needle = norm(q.trim());
      const items = getItems().filter((it) => !needle || norm(`${it.label} ${it.sub || ""}`).includes(needle));
      menu.innerHTML = items.length
        ? items.slice(0, 30).map((it) => `
          <button class="combo__opt" type="button" data-val="${esc(it.value)}">
            <span>${esc(it.label)}</span>
            ${it.sub ? `<small>${esc(it.sub)}</small>` : ""}
          </button>`).join("")
        : `<div class="combo__empty">Sin coincidencias</div>`;
      menu.hidden = false;
    };

    const pick = (item) => {
      hidden.value = item ? item.value : "";
      input.value = item ? item.label : "";
      input.setCustomValidity("");
      menu.hidden = true;
      if (onSelect) onSelect(item || null);
    };

    input.addEventListener("focus", () => drawMenu(input.value));
    input.addEventListener("input", () => {
      hidden.value = "";
      if (required) input.setCustomValidity("Selecciona una opción de la lista.");
      drawMenu(input.value);
    });
    input.addEventListener("blur", () => setTimeout(() => (menu.hidden = true), 120));

    menu.addEventListener("mousedown", (e) => {
      const opt = e.target.closest(".combo__opt");
      if (!opt) return;
      e.preventDefault();
      const item = getItems().find((it) => String(it.value) === opt.dataset.val);
      if (item) pick(item);
    });

    return {
      setValue(val) {
        const item = getItems().find((it) => String(it.value) === String(val));
        pick(item || null);
      },
      clear() { pick(null); }
    };
  }

  const $login = $("#login"), $loginForm = $("#login-form"), $loginMsg = $("#login-msg");
  const $panel = $("#panel"), $logout = $("#logout"), $newBtn = $("#open-new-client"), $msg = $("#admin-msg");

  /* ---------- Helpers de cálculo ---------- */
  const treatmentsForLead = (lead) => {
    const list = treatments.filter((t) => t.lead_id === lead.id);
    if (list.length) return list;
    return lead.service || Number(lead.total_amount || 0) > 0
      ? [{ id: null, lead_id: lead.id, service_name: lead.service || "Asesoría general", total_amount: Number(lead.total_amount || 0), sessions_total: Number(lead.sessions_total || 1), sessions_done: Number(lead.sessions_done || 0), status: lead.status === "atendido" ? "completado" : "activo" }]
      : [];
  };
  const totalForLead = (lead) => {
    const list = treatments.filter((t) => t.lead_id === lead.id);
    return list.length
      ? list.reduce((a, t) => a + Number(t.total_amount || 0), 0)
      : Number(lead.total_amount || 0);
  };
  const paidForLead = (leadId) => payments.filter((p) => p.lead_id === leadId).reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const balanceForLead = (lead) => Math.max(0, totalForLead(lead) - paidForLead(lead.id));
  const creditForLead = (lead) => Math.max(0, paidForLead(lead.id) - totalForLead(lead));
  const leadById = (id) => leads.find((l) => l.id === id);

  function balanceBadge(lead) {
    const total = totalForLead(lead);
    const paid = paidForLead(lead.id);
    const due = Math.max(0, total - paid);
    const credit = Math.max(0, paid - total);
    if (credit > 0) return `<span class="badge-pill badge-ok">A favor: ${money(credit)}</span>`;
    if (due > 0) return `<span class="badge-pill badge-due">Por cobrar: ${money(due)}</span>`;
    if (total > 0) return `<span class="badge-pill badge-ok">Pagado completo</span>`;
    return `<span class="badge-pill badge-neutral">Valoración</span>`;
  }

  const SESSION_KEY = "sdbeauty_admin_session";
  let refreshToken = null;

  function saveSession(data) {
    token = data?.access_token || null;
    refreshToken = data?.refresh_token || null;
    if (token) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ access_token: token, refresh_token: refreshToken }));
    }
  }

  function clearSession() {
    token = null;
    refreshToken = null;
    sessionStorage.removeItem(SESSION_KEY);
  }

  async function refreshSession() {
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${SUPABASE.url}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: SUPABASE.anonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken })
      });
      if (!res.ok) return false;
      saveSession(await res.json());
      return Boolean(token);
    } catch { return false; }
  }

  /* ---------- Sesión ---------- */
  function showLogin(message = "") {
    clearSession();
    leads = [];
    treatments = [];
    payments = [];
    logs = [];
    products = [];
    productSales = [];
    $panel.hidden = true;
    $logout.hidden = true;
    $newBtn.hidden = true;
    $login.hidden = false;
    $loginMsg.textContent = message;
  }

  function showPanel() {
    $login.hidden = true;
    $panel.hidden = false;
    $logout.hidden = false;
    $newBtn.hidden = false;
  }

  if (!SUPABASE_READY) {
    showLogin("Falta configurar Supabase en data.js (SUPABASE.url y SUPABASE.anonKey).");
    $$("input, button", $loginForm).forEach((el) => (el.disabled = true));
  }

  /* ---------- API ---------- */
  async function api(path, { method = "GET", body, prefer } = {}, retried = false) {
    const headers = { apikey: SUPABASE.anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    if (prefer) headers.Prefer = prefer;
    const res = await fetch(`${SUPABASE.url}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401) {
      if (!retried && await refreshSession()) return api(path, { method, body, prefer }, true);
      showLogin("Tu sesión expiró. Vuelve a ingresar.");
      throw new Error("401");
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.status === 204 ? null : res.json();
  }

  function flash(text) {
    $msg.textContent = text;
    clearTimeout(flash.t);
    flash.t = setTimeout(() => ($msg.textContent = ""), 2500);
  }

  async function load() {
    $msg.textContent = "Cargando…";
    try {
      const [l, trt, p, g, pr, ps] = await Promise.all([
        api("/rest/v1/leads?select=*&order=created_at.desc&limit=500"),
        api("/rest/v1/client_treatments?select=*&order=created_at.desc&limit=500"),
        api("/rest/v1/payments?select=*&order=paid_at.desc&limit=500"),
        api("/rest/v1/client_logs?select=*&order=created_at.desc&limit=500"),
        api("/rest/v1/products?select=*&order=name.asc"),
        api("/rest/v1/product_sales?select=*&order=sold_at.desc&limit=500")
      ]);
      leads = l || [];
      treatments = trt || [];
      payments = p || [];
      logs = g || [];
      products = pr || [];
      productSales = ps || [];
      $msg.textContent = "";
      renderAll();
    } catch (err) {
      if (err.message !== "401") $msg.textContent = "No se pudieron cargar los datos.";
    }
  }

  /* ---------- Calendario y Solicitudes Web ---------- */
  function hoursForDate(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const day = new Date(y, m - 1, d).getDay();
    if (day === 0) return [];
    if (day === 6) return [9, 10, 11, 12, 13, 14];
    return [9, 10, 11, 12, 13, 14, 15, 16, 17];
  }

  function busyMapForDate(dateStr) {
    const map = new Map();
    leads.forEach((l) => {
      if (!l.appointment_at || ["cancelado", "no_asistio"].includes(l.status)) return;
      const d = new Date(l.appointment_at);
      if (localDateKey(d) === dateStr) map.set(d.getHours(), l);
    });
    return map;
  }

  function renderWebLeads() {
    const webLeads = leads.filter((l) => l.status === "nuevo");
    const box = $("#web-leads-box");
    box.hidden = webLeads.length === 0;
    if (!webLeads.length) return;
    $("#web-leads-count").textContent = `${webLeads.length} nueva${webLeads.length === 1 ? "" : "s"}`;
    $("#web-leads-list").innerHTML = webLeads.map((l) => `
      <article class="inbox-card">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
          <strong>${esc(l.name)}</strong>
          <small style="color:var(--muted)">${esc(l.source)} · ${fmtDate(l.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
        </div>
        <div><small style="color:var(--adm-gold-text);font-weight:600">${esc(l.service || "Asesoría / Valoración general")}</small></div>
        ${l.message ? `<div style="font-style:italic;color:var(--muted)">“${esc(l.message)}”</div>` : ""}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto">
          <button class="btn btn--primary btn--sm" type="button" data-open-client="${esc(l.id)}">Agendar / Ver ficha</button>
          <a class="btn btn--soft btn--sm" href="${waHref(l, "primer")}" target="_blank" rel="noopener">WhatsApp</a>
        </div>
      </article>`).join("");
  }

  function renderCalendar() {
    $("#cal-date").value = calDateStr;
    const [y, m, d] = calDateStr.split("-").map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" });
    $("#cal-day-label").textContent = label.charAt(0).toUpperCase() + label.slice(1);

    const hours = hoursForDate(calDateStr);
    const slotsEl = $("#cal-slots");
    if (!hours.length) {
      slotsEl.innerHTML = `<div style="grid-column:1/-1;color:var(--muted);font-size:.84rem;padding:8px 0">Domingo cerrado (atención Lun–Vie 09:00–18:00 · Sáb 09:00–15:00).</div>`;
      return;
    }
    const busy = busyMapForDate(calDateStr);
    slotsEl.innerHTML = hours.map((h) => {
      const hh = `${String(h).padStart(2, "0")}:00`;
      const l = busy.get(h);
      if (l) {
        return `
          <button class="slot-btn is-busy" type="button" data-open-client="${esc(l.id)}">
            <strong><span>${hh}</span><span>Ocupado</span></strong>
            <small>${esc(l.name)}</small>
            <small style="color:var(--adm-gold-text)">${esc(l.service || "Cita")}</small>
          </button>`;
      }
      return `
        <button class="slot-btn is-free" type="button" data-book-slot="${calDateStr}T${hh}">
          <strong><span>${hh}</span><span>Disponible</span></strong>
          <small>Clic para agendar</small>
        </button>`;
    }).join("");
  }

  function renderSlotPicker(containerSel, dateStr, selectedHour, onPick) {
    const el = $(containerSel);
    if (!el || !dateStr) return;
    const hours = hoursForDate(dateStr);
    if (!hours.length) {
      el.innerHTML = `<small style="color:var(--muted)">Domingo cerrado.</small>`;
      return;
    }
    const busy = busyMapForDate(dateStr);
    el.innerHTML = hours.map((h) => {
      const hh = `${String(h).padStart(2, "0")}:00`;
      const isBusy = busy.has(h);
      const isSel = Number(selectedHour) === h;
      return `<button type="button" class="slot-chip ${isBusy ? "is-busy" : isSel ? "is-selected" : "is-free"}" ${isBusy ? "disabled title=\"Ocupado\"" : ""} data-pick-hour="${hh}">${hh}</button>`;
    }).join("");
    el.onclick = (e) => {
      const b = e.target.closest("[data-pick-hour]");
      if (!b || b.disabled) return;
      onPick(b.dataset.pickHour);
      renderSlotPicker(containerSel, dateStr, parseInt(b.dataset.pickHour, 10), onPick);
    };
  }

  /* ---------- Render Agenda ---------- */
  function renderAgenda() {
    const todayStr = new Date().toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" });
    $("#agenda-date-title").textContent = todayStr.charAt(0).toUpperCase() + todayStr.slice(1);

    renderWebLeads();
    renderCalendar();
    checkReminders(false);

    const allScheduled = leads
      .filter((l) => l.appointment_at && !["cancelado", "no_asistio"].includes(l.status))
      .sort((a, b) => new Date(a.appointment_at) - new Date(b.appointment_at));

    const now = new Date();
    const todayCount = allScheduled.filter((l) => {
      const d = new Date(l.appointment_at);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    }).length;
    const pendingConfirm = leads.filter((l) => l.status === "nuevo" || l.status === "contactado").length;

    $("#agenda-kpis").innerHTML = `
      <div class="kpi"><small>Citas de hoy</small><strong>${todayCount}</strong><span class="kpi__sub">Programadas para hoy</span></div>
      <div class="kpi"><small>Próximas citas</small><strong>${allScheduled.length}</strong><span class="kpi__sub">En agenda activa</span></div>
      <div class="kpi kpi--highlight"><small>Solicitudes / por confirmar</small><strong>${pendingConfirm}</strong><span class="kpi__sub">Web o seguimiento WhatsApp</span></div>
    `;

    const aq = norm($("#agenda-q")?.value.trim() || "");
    const scheduled = allScheduled.filter((l) =>
      (agendaFilter === "all" || (agendaFilter === "due" && balanceForLead(l) > 0) || l.status === agendaFilter) &&
      (!aq || norm(`${l.name} ${l.phone} ${l.service || ""}`).includes(aq)));

    const root = $("#agenda-list");
    if (!scheduled.length) {
      root.innerHTML = `<div class="card-box" style="grid-column:1/-1;text-align:center;color:var(--muted)">No hay citas con ese filtro.</div>`;
      return;
    }

    root.innerHTML = scheduled.map((l) => {
      const paid = paidForLead(l.id);
      const badge = balanceBadge(l);
      const trts = treatmentsForLead(l);
      const mainTrt = trts[0];
      const pct = mainTrt && mainTrt.sessions_total > 1 ? Math.min(100, Math.round(((mainTrt.sessions_done || 0) / mainTrt.sessions_total) * 100)) : 0;
      return `
        <article class="agenda-card">
          <div class="agenda-card__top">
            <span class="agenda-time">${fmtDate(l.appointment_at, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            ${badge}
          </div>
          <div>
            <strong style="font-size:1.02rem">${esc(l.name)}</strong>
            <small style="display:block;color:var(--muted)">${esc(l.phone)} · ${esc(trts.map((t) => t.service_name).join(" + ") || "Asesoría general")}</small>
            ${paid > 0 ? `<small style="display:block;color:#1d6b42;font-weight:600">Abonado: ${money(paid)}</small>` : ""}
            ${mainTrt && mainTrt.sessions_total > 1 ? `
              <div style="margin-top:8px">
                <small style="color:var(--adm-gold-text);font-weight:600">Sesión ${mainTrt.sessions_done || 0} de ${mainTrt.sessions_total}</small>
                <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
              </div>` : ""}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">
            <button class="btn btn--soft btn--sm" type="button" data-open-client="${esc(l.id)}">Ficha y cobros</button>
            <a class="btn btn--primary btn--sm" href="${waHref(l, "recordatorio")}" target="_blank" rel="noopener">Recordar por WhatsApp</a>
          </div>
        </article>`;
    }).join("");
  }

  /* ---------- Render Clientes ---------- */
  function row(l) {
    const key = defaultTemplate(l.status);
    const total = totalForLead(l);
    const paid = paidForLead(l.id);
    const due = Math.max(0, total - paid);
    const credit = Math.max(0, paid - total);
    const trts = treatmentsForLead(l);
    return `
      <tr data-id="${esc(l.id)}">
        <td data-label="Fecha">${fmtDate(l.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}<small>${esc(l.source)}</small></td>
        <td data-label="Cliente">
          <div class="client-cell">
            <span class="avatar">${esc(initials(l.name))}</span>
            <div><strong>${esc(l.name)}</strong><small><a href="tel:+${waNumber(l.phone)}">${esc(l.phone)}</a></small></div>
          </div>
        </td>
        <td data-label="Tratamiento">
          ${esc(trts.map((t) => t.service_name).join(" + ") || "Asesoría general")}
          ${trts.length > 1 ? `<small style="color:var(--adm-gold-text)">${trts.length} tratamientos</small>` : trts[0]?.sessions_total > 1 ? `<small>Sesión ${trts[0].sessions_done || 0} de ${trts[0].sessions_total}</small>` : ""}
          ${l.message ? `<small style="font-style:italic">“${esc(l.message)}”</small>` : ""}
        </td>
        <td data-label="Estado">
          <select data-field="status" aria-label="Estado de ${esc(l.name)}">
            ${STATUSES.map(([v, t]) => `<option value="${v}"${v === l.status ? " selected" : ""}>${t}</option>`).join("")}
          </select>
        </td>
        <td data-label="Cita"><input type="datetime-local" data-field="appointment_at" value="${toLocalInput(l.appointment_at)}" aria-label="Fecha de cita de ${esc(l.name)}"></td>
        <td data-label="Cobros">
          <div>Total: <b>${money(total)}</b></div>
          <small>Abonado: ${money(paid)} · <b style="color:${credit > 0 ? "#1d6b42" : due > 0 ? "#8a5612" : "#1d6b42"}">${credit > 0 ? `A favor ${money(credit)}` : `Por cobrar ${money(due)}`}</b></small>
        </td>
        <td data-label="Acciones">
          <div style="display:grid;gap:6px;min-width:155px">
            <button class="btn btn--soft btn--sm" type="button" data-open-client="${esc(l.id)}">Ficha y bitácora</button>
            <div style="display:flex;gap:4px">
              <select data-tpl aria-label="Plantilla de mensaje" style="flex:1;min-width:90px">
                ${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}"${k === key ? " selected" : ""}>${t.label}</option>`).join("")}
              </select>
              <a class="btn btn--primary btn--sm" data-wa href="${waHref(l, key)}" target="_blank" rel="noopener">WA</a>
            </div>
          </div>
        </td>
      </tr>`;
  }

  function renderClients() {
    const pendingCount = leads.filter((l) => balanceForLead(l) > 0).length;
    const pills = [
      ["all", `Todos (${leads.length})`],
      ["saldo_pendiente", `Con saldo (${pendingCount})`],
      ...STATUSES.slice(0, 4).map(([v, t]) => [v, `${t} (${leads.filter((l) => l.status === v).length})`])
    ];
    $("#client-pills").innerHTML = pills
      .map(([v, label]) => `<button class="filter-pill" type="button" data-client-filter="${v}" aria-pressed="${clientFilter === v}">${label}</button>`)
      .join("");

    const q = $("#q").value.trim().toLowerCase();
    const list = leads.filter((l) => {
      const matchStatus = clientFilter === "all"
        || (clientFilter === "saldo_pendiente" && balanceForLead(l) > 0)
        || l.status === clientFilter;
      const matchQ = !q || `${l.name} ${l.phone} ${l.service || ""}`.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });

    $("#rows").innerHTML = list.length
      ? list.map(row).join("")
      : `<tr><td class="empty-row" colspan="7">No hay clientes con ese filtro.</td></tr>`;
  }

  /* ---------- Render Finanzas ---------- */
  function renderFinance() {
    const now = new Date();
    const sameDay = (iso) => {
      const d = new Date(iso);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    };
    const sameMonth = (iso) => {
      const d = new Date(iso);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    };

    const todaySum = payments.filter((p) => sameDay(p.paid_at)).reduce((a, p) => a + Number(p.amount), 0);
    const monthSum = payments.filter((p) => sameMonth(p.paid_at)).reduce((a, p) => a + Number(p.amount), 0);
    const pendingList = leads
      .map((l) => ({ lead: l, paid: paidForLead(l.id), due: balanceForLead(l) }))
      .filter((x) => x.due > 0);
    const pendingSum = pendingList.reduce((a, x) => a + x.due, 0);

    const byMethod = ["efectivo", "transferencia", "tarjeta"]
      .map((m) => `${METHOD_LABELS[m]}: ${money(payments.filter((p) => p.method === m).reduce((a, p) => a + Number(p.amount), 0))}`)
      .join(" · ");

    $("#finance-kpis").innerHTML = `
      <div class="kpi"><small>Cobrado hoy</small><strong>${money(todaySum)}</strong><span class="kpi__sub">Ingresos del día</span></div>
      <div class="kpi"><small>Cobrado este mes</small><strong>${money(monthSum)}</strong><span class="kpi__sub">${byMethod}</span></div>
      <div class="kpi"><small>Saldos por cobrar</small><strong>${money(pendingSum)}</strong><span class="kpi__sub">${pendingList.length} clienta(s) con saldo</span></div>
    `;

    $("#pending-rows").innerHTML = pendingList.length
      ? pendingList.map(({ lead: l, paid, due }) => `
        <tr>
          <td data-label="Clienta"><strong>${esc(l.name)}</strong><small>${esc(l.phone)}</small></td>
          <td data-label="Tratamiento">${esc(l.service || "Tratamiento")}</td>
          <td data-label="Total">${money(totalForLead(l))}</td>
          <td data-label="Abonado">${money(paid)}</td>
          <td data-label="Saldo"><strong style="color:#8a5612">${money(due)}</strong></td>
          <td data-label="Acciones">
            <button class="btn btn--primary btn--sm" type="button" data-quick-pay="${esc(l.id)}" data-due="${due}">Cobrar saldo</button>
            <button class="btn btn--outline btn--sm" type="button" data-open-client="${esc(l.id)}">Ver ficha</button>
          </td>
        </tr>`).join("")
      : `<tr><td class="empty-row" colspan="6">No hay saldos pendientes por cobrar.</td></tr>`;

    $("#payment-rows").innerHTML = payments.length
      ? payments.map((p) => {
        const l = leadById(p.lead_id);
        return `
          <tr>
            <td data-label="Fecha">${fmtDate(p.paid_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
            <td data-label="Clienta"><strong>${esc(l ? l.name : "Clienta")}</strong><small>${esc(l?.service || "")}</small></td>
            <td data-label="Tipo">${esc(KIND_LABELS[p.kind] || p.kind)}</td>
            <td data-label="Método">${esc(METHOD_LABELS[p.method] || p.method)}</td>
            <td data-label="Nota">${esc(p.note || "—")}</td>
            <td data-label="Monto"><strong>${money(p.amount)}</strong></td>
          </tr>`;
      }).join("")
      : `<tr><td class="empty-row" colspan="6">Aún no hay cobros registrados.</td></tr>`;
  }

  /* ---------- Render Inventario y Ventas ---------- */
  function renderInventory() {
    const q = $("#inv-q").value.trim().toLowerCase();
    const activeProds = products.filter((p) => p.active !== false);
    const lowProds = activeProds.filter((p) => Number(p.stock) <= Number(p.min_stock));

    const now = new Date();
    const monthSales = productSales
      .filter((s) => { const d = new Date(s.sold_at); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); })
      .reduce((a, s) => a + Number(s.total_amount || 0), 0);
    const invValue = activeProds.reduce((a, p) => a + Number(p.stock) * Number(p.sale_price), 0);

    $("#inv-kpis").innerHTML = `
      <div class="kpi"><small>Productos activos</small><strong>${activeProds.length}</strong><span class="kpi__sub">${activeProds.reduce((a, p) => a + Number(p.stock), 0)} unidades totales</span></div>
      <div class="kpi ${lowProds.length ? "kpi--highlight" : ""}"><small>Stock bajo</small><strong>${lowProds.length} alertas</strong><span class="kpi__sub">Requieren reposición</span></div>
      <div class="kpi"><small>Ventas productos (mes)</small><strong>${money(monthSales)}</strong><span class="kpi__sub">${productSales.length} venta(s) registradas</span></div>
      <div class="kpi"><small>Valor en inventario</small><strong>${money(invValue)}</strong><span class="kpi__sub">A precio de venta</span></div>
    `;

    const list = activeProds.filter((p) => {
      const matchCat = invFilter === "all"
        || (invFilter === "low" && Number(p.stock) <= Number(p.min_stock))
        || p.category === invFilter;
      return matchCat && (!q || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q));
    });

    $("#inv-rows").innerHTML = list.length
      ? list.map((p) => {
        const isLow = Number(p.stock) <= Number(p.min_stock);
        return `
          <tr>
            <td data-label="Producto"><strong>${esc(p.name)}</strong>${p.sku ? `<small>SKU: ${esc(p.sku)}</small>` : ""}</td>
            <td data-label="Categoría">${esc(PROD_CATS[p.category] || p.category)}</td>
            <td data-label="Stock">
              <div class="stock-ctrl">
                <button class="stock-btn" type="button" data-stock-id="${esc(p.id)}" data-delta="-1" aria-label="Restar 1 a ${esc(p.name)}">−</button>
                <strong>${p.stock}</strong>
                <button class="stock-btn" type="button" data-stock-id="${esc(p.id)}" data-delta="1" aria-label="Sumar 1 a ${esc(p.name)}">+</button>
                ${isLow ? `<span class="badge-pill badge-due">Bajo (mín ${p.min_stock})</span>` : `<span class="badge-pill badge-ok">OK</span>`}
              </div>
            </td>
            <td data-label="Costo">${money(p.cost_price)}</td>
            <td data-label="Precio venta"><strong>${money(p.sale_price)}</strong></td>
            <td data-label="Acciones" style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn--primary btn--sm" type="button" data-sell-product="${esc(p.id)}" ${p.stock <= 0 ? "disabled" : ""}>Vender</button>
              <button class="btn btn--outline btn--sm" type="button" data-edit-product="${esc(p.id)}">Editar</button>
              <button class="btn btn--outline btn--sm" type="button" data-delete-product="${esc(p.id)}" style="color:#93000a;border-color:rgba(147,0,10,.3)">Eliminar</button>
            </td>
          </tr>`;
      }).join("")
      : `<tr><td class="empty-row" colspan="6">No hay productos con ese filtro.</td></tr>`;

    $("#sale-rows").innerHTML = productSales.length
      ? productSales.map((s) => {
        const prod = products.find((p) => p.id === s.product_id);
        const l = s.lead_id ? leadById(s.lead_id) : null;
        return `
          <tr>
            <td data-label="Fecha">${fmtDate(s.sold_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
            <td data-label="Producto"><strong>${esc(prod ? prod.name : "Producto")}</strong>${s.note ? `<small>${esc(s.note)}</small>` : ""}</td>
            <td data-label="Clienta">${esc(l ? l.name : "Venta directa")}</td>
            <td data-label="Cant.">${s.qty}</td>
            <td data-label="Método">${esc(METHOD_LABELS[s.method] || s.method)}</td>
            <td data-label="Total"><strong>${money(s.total_amount)}</strong></td>
          </tr>`;
      }).join("")
      : `<tr><td class="empty-row" colspan="6">Aún no hay ventas de productos registradas.</td></tr>`;
  }

  /* ---------- Render Dashboard CRM ---------- */
  function renderBars(elId, rows, formatter) {
    const el = $(elId);
    const max = Math.max(1, ...rows.map((r) => r.value));
    el.innerHTML = rows.length
      ? rows.map((r) => `
        <div class="bar-row">
          <div class="bar-row__top">
            <span><strong>${esc(r.label)}</strong>${r.sub ? ` <small style="color:var(--muted)">(${esc(r.sub)})</small>` : ""}</span>
            <span><strong>${formatter(r.value)}</strong></span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((r.value / max) * 100)}%"></div></div>
        </div>`).join("")
      : `<p style="color:var(--muted);font-size:var(--fs-sm);margin:0">Sin datos suficientes todavía.</p>`;
  }

  function renderCrm() {
    const servTotal = payments.reduce((a, p) => a + Number(p.amount || 0), 0);
    const prodTotal = productSales.reduce((a, s) => a + Number(s.total_amount || 0), 0);
    const grandTotal = servTotal + prodTotal;
    const activeClients = leads.filter((l) => !["cancelado", "no_asistio"].includes(l.status)).length;
    const converted = leads.filter((l) => ["agendado", "atendido"].includes(l.status)).length;
    const convRate = leads.length ? Math.round((converted / leads.length) * 100) : 0;
    const avgTicket = activeClients ? grandTotal / activeClients : 0;

    $("#crm-kpis").innerHTML = `
      <div class="kpi"><small>Ingresos totales</small><strong>${money(grandTotal)}</strong><span class="kpi__sub">Servicios ${money(servTotal)} · Productos ${money(prodTotal)}</span></div>
      <div class="kpi"><small>Ticket promedio</small><strong>${money(avgTicket)}</strong><span class="kpi__sub">Por clienta activa</span></div>
      <div class="kpi"><small>Conversión de citas</small><strong>${convRate}%</strong><span class="kpi__sub">${converted} de ${leads.length} leads</span></div>
      <div class="kpi"><small>Clientas activas</small><strong>${activeClients}</strong><span class="kpi__sub">En seguimiento o atención</span></div>
    `;

    // 1. Días con más ventas (0=Dom..6=Sáb, ordenamos Lun..Dom)
    const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const dayTotals = Array(7).fill(0);
    const dayCounts = Array(7).fill(0);
    payments.forEach((p) => { const d = new Date(p.paid_at).getDay(); dayTotals[d] += Number(p.amount || 0); dayCounts[d] += 1; });
    productSales.forEach((s) => { const d = new Date(s.sold_at).getDay(); dayTotals[d] += Number(s.total_amount || 0); dayCounts[d] += 1; });
    const dayRows = [1, 2, 3, 4, 5, 6, 0]
      .map((d) => ({ label: dayNames[d], value: dayTotals[d], sub: `${dayCounts[d]} mov.` }))
      .sort((a, b) => b.value - a.value);
    renderBars("#crm-days", dayRows, money);

    // 2. Servicios más vendidos (por monto pagado + cantidad de clientas)
    const svcMap = new Map();
    leads.forEach((l) => {
      const name = l.service || "Asesoría general";
      const cur = svcMap.get(name) || { count: 0, rev: 0 };
      cur.count += 1;
      cur.rev += paidForLead(l.id);
      svcMap.set(name, cur);
    });
    const svcRows = Array.from(svcMap.entries())
      .map(([label, v]) => ({ label, value: v.rev, rev: v.rev, count: v.count, sub: `${v.count} clienta(s)` }))
      .sort((a, b) => b.rev - a.rev || b.count - a.count)
      .slice(0, 6);
    renderBars("#crm-services", svcRows, (v) => money(v));

    // 3. Horarios más demandados (citas + ventas)
    const slots = [
      { label: "09:00 – 11:00", from: 9, to: 11, count: 0 },
      { label: "11:00 – 13:00", from: 11, to: 13, count: 0 },
      { label: "13:00 – 15:00", from: 13, to: 15, count: 0 },
      { label: "15:00 – 17:00", from: 15, to: 17, count: 0 },
      { label: "17:00 – 19:00", from: 17, to: 24, count: 0 }
    ];
    const bumpHour = (iso) => {
      if (!iso) return;
      const h = new Date(iso).getHours();
      const s = slots.find((x) => h >= x.from && h < x.to) || slots[0];
      s.count += 1;
    };
    leads.forEach((l) => bumpHour(l.appointment_at));
    payments.forEach((p) => bumpHour(p.paid_at));
    productSales.forEach((s) => bumpHour(s.sold_at));
    const maxSlot = Math.max(1, ...slots.map((s) => s.count));
    $("#crm-hours").innerHTML = slots.map((s) => {
      const pct = Math.round((s.count / maxSlot) * 100);
      const isPeak = s.count > 0 && s.count === maxSlot;
      return `
        <div class="col-bar ${isPeak ? "col-bar--peak" : ""}">
          <span class="col-bar__val">${s.count}</span>
          <div class="col-bar__track"><div class="col-bar__fill" style="height:${pct}%"></div></div>
          <span class="col-bar__lbl">${s.label.replace(" – ", "<br>")}</span>
        </div>`;
    }).join("");

    // 4. Clientas top
    const topClients = leads.map((l) => {
      const servSpent = paidForLead(l.id);
      const prodSpent = productSales.filter((s) => s.lead_id === l.id).reduce((a, s) => a + Number(s.total_amount || 0), 0);
      return { lead: l, spent: servSpent + prodSpent, due: balanceForLead(l) };
    }).sort((a, b) => b.spent - a.spent).slice(0, 5);

    $("#crm-top-clients").innerHTML = topClients.length
      ? topClients.map(({ lead: l, spent, due }) => `
        <tr>
          <td data-label="Clienta"><strong>${esc(l.name)}</strong><small>${esc(l.service || "General")}</small></td>
          <td data-label="Consumo"><strong>${money(spent)}</strong></td>
          <td data-label="Saldo" style="color:${due > 0 ? "#8a5612" : "#1d6b42"}">${money(due)}</td>
          <td data-label="Ficha"><button class="btn btn--outline btn--sm" type="button" data-open-client="${esc(l.id)}">Ficha</button></td>
        </tr>`).join("")
      : `<tr><td class="empty-row" colspan="4">Sin datos todavía.</td></tr>`;
  }

  /* ---------- Render Leads (Día / Semana / Mes + Origen) ---------- */
  function leadOriginType(source) {
    const s = String(source || "").toLowerCase();
    if (s.includes("links")) return "links";
    if (s.includes("recepcion")) return "recepcion";
    return "web";
  }

  function inLeadRange(iso, range) {
    if (range === "all") return true;
    const d = new Date(iso);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (range === "day") return d >= startToday;
    if (range === "week") {
      const dayOfWeek = (now.getDay() + 6) % 7; // Lunes = 0
      const startWeek = new Date(startToday);
      startWeek.setDate(startToday.getDate() - dayOfWeek);
      return d >= startWeek;
    }
    if (range === "month") return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    return true;
  }

  function getFilteredLeads() {
    const q = norm($("#leads-q")?.value.trim() || "");
    return leads.filter((l) => {
      if (!inLeadRange(l.created_at, leadsRange)) return false;
      const orig = leadOriginType(l.source);
      if (leadsSource !== "all" && orig !== leadsSource) return false;
      if (q && !norm(`${l.name} ${l.phone} ${l.email || ""} ${l.service || ""} ${l.message || ""}`).includes(q)) return false;
      return true;
    });
  }

  function renderLeads() {
    const inRange = leads.filter((l) => inLeadRange(l.created_at, leadsRange));
    const linksCount = inRange.filter((l) => leadOriginType(l.source) === "links").length;
    const webCount = inRange.filter((l) => leadOriginType(l.source) === "web").length;
    const converted = inRange.filter((l) => ["agendado", "atendido"].includes(l.status)).length;
    const rate = inRange.length ? Math.round((converted / inRange.length) * 100) : 0;

    $("#leads-kpis").innerHTML = `
      <div class="kpi"><small>Total leads</small><strong>${inRange.length}</strong><span class="kpi__sub">En el rango seleccionado</span></div>
      <div class="kpi kpi--highlight"><small>Vía Link in Bio</small><strong>${linksCount}</strong><span class="kpi__sub">Captados desde /links</span></div>
      <div class="kpi"><small>Directo Sitio Web</small><strong>${webCount}</strong><span class="kpi__sub">Formularios del sitio</span></div>
      <div class="kpi"><small>Convertidos a cita</small><strong>${rate}%</strong><span class="kpi__sub">${converted} agendados o atendidos</span></div>
    `;

    const list = getFilteredLeads();
    const originBadge = (src) => {
      const t = leadOriginType(src);
      if (t === "links") return `<span class="badge-pill badge-due">Link in Bio</span>`;
      if (t === "recepcion") return `<span class="badge-pill badge-neutral">Recepción</span>`;
      return `<span class="badge-pill badge-ok">Sitio web</span>`;
    };
    const statusLabel = (st) => (STATUSES.find(([v]) => v === st)?.[1] || st);

    $("#leads-rows").innerHTML = list.length
      ? list.map((l) => `
        <tr>
          <td data-label="Fecha">${fmtDate(l.created_at, { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
          <td data-label="Origen">${originBadge(l.source)}<small>${esc(l.source)}</small></td>
          <td data-label="Contacto">
            <strong>${esc(l.name)}</strong>
            <small>${esc(l.phone)}${l.email ? ` · ${esc(l.email)}` : ""}</small>
          </td>
          <td data-label="Interés">
            ${esc(l.service || "Asesoría general")}
            ${l.message ? `<small style="font-style:italic">“${esc(l.message)}”</small>` : ""}
          </td>
          <td data-label="Estado"><span class="badge-pill badge-neutral">${esc(statusLabel(l.status))}</span></td>
          <td data-label="Acciones" style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn--soft btn--sm" type="button" data-open-client="${esc(l.id)}">Ficha</button>
            ${l.phone && l.phone !== "Por correo" ? `<a class="btn btn--primary btn--sm" href="${waHref(l, "primer")}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          </td>
        </tr>`).join("")
      : `<tr><td class="empty-row" colspan="6">No hay leads en este rango o filtro.</td></tr>`;
  }

  function renderAll() {
    renderAgenda();
    renderLeads();
    renderClients();
    renderFinance();
    renderInventory();
    renderCrm();
    if (activeLeadId && $("#client-modal").open) renderClientModal(activeLeadId);
  }

  /* ---------- Modal Ficha de Cliente (Tratamientos + Siguiente Cita + Cobros + Bitácora) ---------- */
  function renderClientModal(leadId) {
    const l = leadById(leadId);
    if (!l) return;
    activeLeadId = leadId;
    const trts = treatmentsForLead(l);
    $("#cm-title").textContent = l.name;
    $("#cm-sub").textContent = `${l.phone} · ${trts.map((t) => t.service_name).join(" + ") || "Asesoría general"}`;

    $("#cm-treatments-list").innerHTML = trts.length
      ? trts.map((t) => {
        const done = Number(t.sessions_done || 0);
        const tot = Math.max(1, Number(t.sessions_total || 1));
        const pills = Array.from({ length: Math.min(tot, 12) }, (_, i) => {
          const n = i + 1;
          const cls = n <= done ? "is-done" : n === done + 1 ? "is-next" : "";
          return `<span class="ses-pill ${cls}">S${n}</span>`;
        }).join("");
        return `
          <div class="trt-item">
            <div class="trt-item__head">
              <strong>${esc(t.service_name)}</strong>
              <span class="badge-pill ${t.status === "completado" ? "badge-ok" : "badge-due"}">${t.status === "completado" ? "Completado" : `${done}/${tot} sesiones`}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <div class="ses-pills">${pills}</div>
              <div style="display:flex;gap:6px;align-items:center">
                <strong style="font-size:.82rem">${money(t.total_amount)}</strong>
                ${t.id && t.status !== "completado" ? `<button class="btn btn--soft btn--sm" type="button" data-bump-trt="${esc(t.id)}">+1 sesión</button>` : ""}
              </div>
            </div>
          </div>`;
      }).join("")
      : `<div class="trt-item" style="color:var(--muted)">Sin tratamientos asignados aún. Usa "+ Agregar tratamiento".</div>`;

    const trtOptions = (trts.length ? trts.map((t) => t.service_name) : [l.service || "Valoración general"])
      .map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
    $("#cm-next-trt").innerHTML = trtOptions + `<option value="Otro tratamiento">Otro tratamiento</option>`;
    $("#cm-log-trt").innerHTML = trtOptions + `<option value="General">General</option>`;

    const nextDateEl = $("#cm-next-date");
    if (!nextDateEl.value) nextDateEl.value = localDateKey();
    renderSlotPicker("#cm-next-slots", nextDateEl.value, parseInt($("#cm-next-time").value || "10", 10), (hh) => {
      $("#cm-next-time").value = hh;
    });

    const total = totalForLead(l);
    const paid = paidForLead(l.id);
    const due = Math.max(0, total - paid);
    const credit = Math.max(0, paid - total);
    $("#cm-balance-summary").innerHTML = `
      <div class="bal-box"><small>Total ($)</small><strong>${money(total)}</strong></div>
      <div class="bal-box"><small>Abonado ($)</small><strong style="color:#1d6b42">${money(paid)}</strong></div>
      <div class="bal-box ${due > 0 ? "bal-box--due" : ""}"><small>${credit > 0 ? "A favor ($)" : "Por cobrar ($)"}</small><strong style="color:${credit > 0 ? "#1d6b42" : due > 0 ? "#8a5612" : "#1d6b42"}">${money(credit > 0 ? credit : due)}</strong></div>
    `;

    const leadPays = payments.filter((p) => p.lead_id === l.id);
    $("#cm-payments-list").innerHTML = leadPays.length
      ? leadPays.map((p) => `
        <div class="timeline-item">
          <div class="timeline-item__head">
            <span>${esc(KIND_LABELS[p.kind] || p.kind)} · ${esc(METHOD_LABELS[p.method] || p.method)}</span>
            <span>${money(p.amount)}</span>
          </div>
          <div>${fmtDate(p.paid_at, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}${p.note ? ` — ${esc(p.note)}` : ""}</div>
        </div>`).join("")
      : `<div class="timeline-item" style="color:var(--muted)">Sin cobros registrados para esta clienta.</div>`;

    const leadLogs = logs.filter((g) => g.lead_id === l.id);
    $("#cm-logs-list").innerHTML = leadLogs.length
      ? leadLogs.map((g) => `
        <div class="timeline-item">
          <div class="timeline-item__head">
            <span>${esc(LOG_LABELS[g.entry_type] || g.entry_type)}${g.treatment_name ? ` · ${esc(g.treatment_name)}` : ""}${g.session_num ? ` (Sesión ${g.session_num})` : ""}</span>
            <span>${fmtDate(g.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          <div>${esc(g.summary)}</div>
        </div>`).join("")
      : `<div class="timeline-item" style="color:var(--muted)">Sin registros en la bitácora todavía.</div>`;
  }

  function openClientModal(leadId) {
    renderClientModal(leadId);
    $("#client-modal").showModal();
  }

  /* ---------- Acciones de escritura (BDD) ---------- */
  async function createPayment({ lead_id, amount, kind, method, note }) {
    const payload = {
      lead_id,
      amount: Number(amount),
      kind,
      method,
      note: (note || "").trim(),
      paid_at: new Date().toISOString()
    };
    const [created] = await api("/rest/v1/payments", { method: "POST", body: payload, prefer: "return=representation" });
    payments.unshift(created);
    flash("Cobro registrado");
    renderAll();
  }

  async function createLog({ lead_id, treatment_name, entry_type, session_num, summary }) {
    const payload = {
      lead_id,
      treatment_name: treatment_name || null,
      entry_type,
      session_num: session_num ? Number(session_num) : null,
      summary: summary.trim()
    };
    const [created] = await api("/rest/v1/client_logs", { method: "POST", body: payload, prefer: "return=representation" });
    logs.unshift(created);
    flash("Registro agregado a la bitácora");
    renderAll();
  }

  /* ---------- Eventos globales ---------- */
  $$(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      $$(".tab-btn").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === target));
      ["agenda", "leads", "clients", "finance", "inventory", "crm"].forEach((t) => ($(`#view-${t}`).hidden = t !== target));
    });
  });

  $$("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => $(`#${btn.dataset.closeModal}`).close());
  });

  // Combos buscables en modales
  const ncServiceCombo = setupCombo("#combo-nc-service", {
    getItems: () => [{ value: "", label: "Asesoría / Valoración general" }, ...SERVICES.map((s) => ({ value: s.name, label: s.name }))]
  });
  const qpLeadCombo = setupCombo("#combo-qp-lead", {
    required: true,
    getItems: () => leads.map((l) => ({ value: l.id, label: l.name, sub: `${l.phone} · ${l.service || "General"}` }))
  });
  const psProductCombo = setupCombo("#combo-ps-product", {
    required: true,
    getItems: () => products
      .filter((p) => p.active !== false && Number(p.stock) > 0)
      .map((p) => ({ value: p.id, label: p.name, sub: `Stock: ${p.stock} · ${money(p.sale_price)}${p.sku ? ` · ${p.sku}` : ""}`, price: p.sale_price })),
    onSelect(item) {
      $("#ps-form").unit_price.value = item ? Number(item.price).toFixed(2) : "0.00";
      updateSalePreview();
    }
  });
  const psLeadCombo = setupCombo("#combo-ps-lead", {
    getItems: () => leads.map((l) => ({ value: l.id, label: l.name, sub: l.phone }))
  });
  const cmTrtCombo = setupCombo("#combo-cm-trt", {
    required: true,
    getItems: () => SERVICES.map((s) => ({ value: s.name, label: s.name, sub: s.priceFrom ? `Desde $${s.priceFrom}` : "" }))
  });

  $loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    $loginMsg.textContent = "Ingresando…";
    try {
      const res = await fetch(`${SUPABASE.url}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey: SUPABASE.anonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ email: String(fd.get("email") || "").trim(), password: fd.get("password") })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const code = err.error_code || err.msg || err.error_description || "";
        $loginMsg.textContent = /not_confirmed|confirm/i.test(code)
          ? "Falta confirmar el correo del usuario en Supabase (Authentication → Users → Auto Confirm)."
          : /provider/i.test(code)
            ? "El proveedor Email está desactivado en Supabase Auth."
            : "Correo o contraseña incorrectos.";
        return;
      }
      saveSession(await res.json());
      e.target.reset();
      $loginMsg.textContent = "";
      showPanel();
      load();
    } catch {
      $loginMsg.textContent = "No pudimos conectar. Revisa tu conexión.";
    }
  });

  $logout.addEventListener("click", () => showLogin());
  $("#logout-mob").addEventListener("click", () => showLogin());
  $("#refresh").addEventListener("click", load);
  $("#refresh-agenda").addEventListener("click", load);
  $("#agenda-q").addEventListener("input", renderAgenda);
  $("#q").addEventListener("input", renderClients);
  $("#leads-q").addEventListener("input", renderLeads);

  $("#leads-range-pills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lead-range]");
    if (!b) return;
    leadsRange = b.dataset.leadRange;
    $$("[data-lead-range]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    renderLeads();
  });

  $("#leads-source-pills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lead-src]");
    if (!b) return;
    leadsSource = b.dataset.leadSrc;
    $$("[data-lead-src]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    renderLeads();
  });

  $("#export-leads-csv").addEventListener("click", () => {
    const rows = getFilteredLeads();
    if (!rows.length) { flash("No hay leads para exportar en este filtro."); return; }
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Fecha", "Origen", "Nombre", "WhatsApp", "Correo", "Tratamiento", "Estado", "Mensaje"];
    const csv = [header.map(cell).join(","), ...rows.map((l) => [
      fmtDate(l.created_at, { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }),
      leadOriginType(l.source) === "links" ? "Link in Bio" : leadOriginType(l.source) === "recepcion" ? "Recepción" : "Sitio web",
      l.name, l.phone, l.email || "", l.service || "", l.status, l.message || ""
    ].map(cell).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sdbeauty-leads-${leadsRange}-${localDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $("#agenda-filters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ag-filter]");
    if (!b) return;
    agendaFilter = b.dataset.agFilter;
    $$("[data-ag-filter]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    renderAgenda();
  });

  $("#client-pills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-client-filter]");
    if (!b) return;
    clientFilter = b.dataset.clientFilter;
    renderClients();
  });

  $("#inv-pills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-inv-filter]");
    if (!b) return;
    invFilter = b.dataset.invFilter;
    $$("[data-inv-filter]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    renderInventory();
  });

  const shiftCalDate = (days) => {
    const [y, m, d] = calDateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    calDateStr = localDateKey(dt);
    renderCalendar();
  };
  $("#cal-prev").addEventListener("click", () => shiftCalDate(-1));
  $("#cal-next").addEventListener("click", () => shiftCalDate(1));
  $("#cal-today").addEventListener("click", () => { calDateStr = localDateKey(); renderCalendar(); });
  $("#cal-tomorrow").addEventListener("click", () => { calDateStr = localDateKey(new Date(Date.now() + 86400000)); renderCalendar(); });
  $("#cal-date").addEventListener("change", (e) => { if (e.target.value) { calDateStr = e.target.value; renderCalendar(); } });

  document.addEventListener("click", async (e) => {
    const bookBtn = e.target.closest("[data-book-slot]");
    if (bookBtn) { openNewClientModal(bookBtn.dataset.bookSlot); return; }

    const bumpBtn = e.target.closest("[data-bump-trt]");
    if (bumpBtn) {
      const t = treatments.find((x) => x.id === bumpBtn.dataset.bumpTrt);
      if (!t) return;
      const nextDone = Number(t.sessions_done || 0) + 1;
      const nextStatus = nextDone >= Number(t.sessions_total || 1) ? "completado" : "activo";
      try {
        await api(`/rest/v1/client_treatments?id=eq.${t.id}`, { method: "PATCH", body: { sessions_done: nextDone, status: nextStatus }, prefer: "return=minimal" });
        t.sessions_done = nextDone;
        t.status = nextStatus;
        flash(`Sesión ${nextDone}/${t.sessions_total} registrada`);
        renderAll();
      } catch { flash("No se pudo actualizar la sesión."); }
      return;
    }

    const openBtn = e.target.closest("[data-open-client]");
    if (openBtn) { openClientModal(openBtn.dataset.openClient); return; }

    const qpBtn = e.target.closest("[data-quick-pay]");
    if (qpBtn) {
      const form = $("#qp-form");
      form.reset();
      qpLeadCombo.setValue(qpBtn.dataset.quickPay);
      form.amount.value = Number(qpBtn.dataset.due || 0).toFixed(2);
      form.kind.value = "saldo";
      $("#quick-pay-modal").showModal();
    }
  });

  const syncNcSlots = () => {
    const val = $("#nc-appt").value;
    const datePart = val ? val.slice(0, 10) : calDateStr;
    const hrPart = val && val.includes("T") ? parseInt(val.slice(11, 13), 10) : null;
    renderSlotPicker("#nc-slots", datePart, hrPart, (hh) => {
      $("#nc-appt").value = `${datePart}T${hh}`;
    });
  };
  $("#nc-appt").addEventListener("change", syncNcSlots);

  const openNewClientModal = (prefillSlot = "") => {
    $("#nc-form").reset();
    ncServiceCombo.clear();
    if (typeof prefillSlot === "string" && prefillSlot) {
      $("#nc-appt").value = prefillSlot;
    } else {
      $("#nc-appt").value = `${calDateStr}T10:00`;
    }
    syncNcSlots();
    $("#new-client-modal").showModal();
  };
  $("#open-new-client").addEventListener("click", () => openNewClientModal());
  $("#open-new-client-mob").addEventListener("click", () => openNewClientModal());
  $("#agenda-quick-new").addEventListener("click", () => openNewClientModal());
  $("#open-quick-pay").addEventListener("click", () => {
    $("#qp-form").reset();
    qpLeadCombo.clear();
    $("#quick-pay-modal").showModal();
  });

  $("#rows").addEventListener("change", async (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const lead = leadById(tr.dataset.id);
    if (!lead) return;

    if (e.target.matches("[data-tpl]")) {
      $("[data-wa]", tr).href = waHref(lead, e.target.value);
      return;
    }
    const field = e.target.dataset.field;
    if (!field) return;
    let value = e.target.value;
    if (field === "appointment_at") value = value ? new Date(value).toISOString() : null;

    try {
      await api(`/rest/v1/leads?id=eq.${lead.id}`, { method: "PATCH", body: { [field]: value }, prefer: "return=minimal" });
      lead[field] = value;
      flash("Guardado");
      renderAll();
    } catch (err) {
      if (err.message !== "401") flash("No se pudo guardar. Intenta de nuevo.");
    }
  });

  $("#cm-toggle-add-trt").addEventListener("click", () => {
    const f = $("#cm-add-trt-form");
    f.hidden = !f.hidden;
    if (!f.hidden) { f.reset(); cmTrtCombo.clear(); }
  });

  $("#cm-add-trt-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const l = leadById(activeLeadId);
    if (!l) return;
    const fd = new FormData(e.target);
    const trt = {
      lead_id: l.id,
      service_name: fd.get("service_name").trim(),
      total_amount: Number(fd.get("total_amount") || 0),
      sessions_total: Math.max(1, Number(fd.get("sessions_total") || 1)),
      sessions_done: 0,
      status: "activo"
    };
    try {
      const res = await api("/rest/v1/client_treatments", { method: "POST", body: trt, prefer: "return=representation" });
      const created = res[0];
      treatments.unshift(created);
      const newTotal = totalForLead(l);
      await api(`/rest/v1/leads?id=eq.${l.id}`, { method: "PATCH", body: { total_amount: newTotal }, prefer: "return=minimal" });
      l.total_amount = newTotal;
      e.target.reset();
      e.target.hidden = true;
      flash("Tratamiento agregado");
      renderAll();
    } catch { flash("No se pudo agregar el tratamiento."); }
  });

  $("#cm-next-date").addEventListener("change", () => {
    renderSlotPicker("#cm-next-slots", $("#cm-next-date").value, parseInt($("#cm-next-time").value || "10", 10), (hh) => {
      $("#cm-next-time").value = hh;
    });
  });

  $("#cm-next-appt-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const l = leadById(activeLeadId);
    if (!l) return;
    const fd = new FormData(e.target);
    const iso = new Date(`${fd.get("date")}T${fd.get("time")}`).toISOString();
    const trtName = fd.get("treatment_name");
    try {
      await api(`/rest/v1/leads?id=eq.${l.id}`, { method: "PATCH", body: { appointment_at: iso, status: "agendado" }, prefer: "return=minimal" });
      l.appointment_at = iso;
      l.status = "agendado";
      await createLog({
        lead_id: l.id,
        treatment_name: trtName,
        entry_type: "seguimiento",
        session_num: null,
        summary: `Siguiente cita agendada para ${trtName}: ${fmtDate(iso, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.`
      });
      flash("Siguiente cita agendada");
      renderAll();
    } catch { flash("No se pudo agendar la siguiente cita."); }
  });

  $("#cm-pay-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await createPayment({
        lead_id: activeLeadId,
        amount: fd.get("amount"),
        kind: fd.get("kind"),
        method: fd.get("method"),
        note: fd.get("note")
      });
      e.target.reset();
    } catch { flash("No se pudo registrar el cobro."); }
  });

  $("#cm-log-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await createLog({
        lead_id: activeLeadId,
        treatment_name: fd.get("treatment_name"),
        entry_type: fd.get("entry_type"),
        session_num: fd.get("session_num"),
        summary: fd.get("summary")
      });
      e.target.reset();
    } catch { flash("No se pudo guardar en la bitácora."); }
  });

  $("#qp-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await createPayment({
        lead_id: fd.get("lead_id"),
        amount: fd.get("amount"),
        kind: fd.get("kind"),
        method: fd.get("method"),
        note: fd.get("note")
      });
      e.target.reset();
      $("#quick-pay-modal").close();
    } catch { flash("No se pudo registrar el cobro."); }
  });

  $("#nc-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const appt = fd.get("appointment_at");
    const newLead = {
      name: fd.get("name").trim(),
      phone: fd.get("phone").trim(),
      service: fd.get("service") || null,
      status: fd.get("status"),
      appointment_at: appt ? new Date(appt).toISOString() : null,
      source: "recepcion",
      total_amount: Number(fd.get("total_amount") || 0),
      sessions_total: Math.max(1, Number(fd.get("sessions_total") || 1)),
      sessions_done: 0,
      notes: ""
    };
    try {
      const res = await api("/rest/v1/leads", { method: "POST", body: newLead, prefer: "return=representation" });
      const created = res[0];
      leads.unshift(created);
      if (created.service || created.total_amount > 0) {
        const trt = {
          lead_id: created.id,
          service_name: created.service || "Valoración general",
          total_amount: Number(created.total_amount || 0),
          sessions_total: Math.max(1, Number(created.sessions_total || 1)),
          sessions_done: 0,
          status: "activo"
        };
        const [tRes] = await api("/rest/v1/client_treatments", { method: "POST", body: trt, prefer: "return=representation" });
        treatments.unshift(tRes);
      }
      const initialPay = Number(fd.get("initial_payment") || 0);
      if (initialPay > 0) {
        await createPayment({
          lead_id: created.id,
          amount: initialPay,
          kind: initialPay >= created.total_amount && created.total_amount > 0 ? "pago_total" : "abono",
          method: fd.get("method"),
          note: "Abono inicial en recepción"
        });
      }
      e.target.reset();
      $("#new-client-modal").close();
      flash("Cliente registrado");
      renderAll();
    } catch { flash("No se pudo guardar el cliente."); }
  });

  /* ---------- Eventos Inventario y Ventas ---------- */
  $("#inv-q").addEventListener("input", renderInventory);
  $("#open-new-product").addEventListener("click", () => {
    const f = $("#np-form");
    f.reset();
    f.id.value = "";
    $("#np-title").textContent = "Nuevo producto en inventario";
    $("#new-product-modal").showModal();
  });

  function openSaleModal(preselectProductId = "") {
    const form = $("#ps-form");
    form.reset();
    psLeadCombo.clear();
    if (preselectProductId) {
      psProductCombo.setValue(preselectProductId);
    } else {
      psProductCombo.clear();
      form.unit_price.value = "0.00";
    }
    updateSalePreview();
    $("#product-sale-modal").showModal();
  }

  function updateSalePreview() {
    const form = $("#ps-form");
    const total = Number(form.qty.value || 0) * Number(form.unit_price.value || 0);
    $("#ps-total-preview").textContent = `Total: ${money(total)}`;
  }

  $("#open-product-sale").addEventListener("click", () => openSaleModal());
  $("#ps-form").qty.addEventListener("input", updateSalePreview);
  $("#ps-form").unit_price.addEventListener("input", updateSalePreview);

  document.addEventListener("click", async (e) => {
    const sellBtn = e.target.closest("[data-sell-product]");
    if (sellBtn) { openSaleModal(sellBtn.dataset.sellProduct); return; }

    const editBtn = e.target.closest("[data-edit-product]");
    if (editBtn) {
      const p = products.find((x) => x.id === editBtn.dataset.editProduct);
      if (!p) return;
      const f = $("#np-form");
      f.id.value = p.id;
      f.name.value = p.name;
      f.category.value = p.category;
      f.sku.value = p.sku || "";
      f.stock.value = p.stock;
      f.min_stock.value = p.min_stock;
      f.cost_price.value = p.cost_price;
      f.sale_price.value = p.sale_price;
      $("#np-title").textContent = "Editar producto";
      $("#new-product-modal").showModal();
      return;
    }

    const delBtn = e.target.closest("[data-delete-product]");
    if (delBtn) {
      const p = products.find((x) => x.id === delBtn.dataset.deleteProduct);
      if (!p || !confirm(`¿Eliminar "${p.name}" del inventario?`)) return;
      const hasSales = productSales.some((s) => s.product_id === p.id);
      try {
        if (hasSales) {
          await api(`/rest/v1/products?id=eq.${p.id}`, { method: "PATCH", body: { active: false }, prefer: "return=minimal" });
          p.active = false;
          flash("Producto archivado (tiene ventas registradas)");
        } else {
          await api(`/rest/v1/products?id=eq.${p.id}`, { method: "DELETE", prefer: "return=minimal" });
          products = products.filter((x) => x.id !== p.id);
          flash("Producto eliminado");
        }
        renderAll();
      } catch { flash("No se pudo eliminar el producto."); }
      return;
    }

    const stockBtn = e.target.closest("[data-stock-id]");
    if (stockBtn) {
      const p = products.find((x) => x.id === stockBtn.dataset.stockId);
      if (!p) return;
      const next = Math.max(0, Number(p.stock) + Number(stockBtn.dataset.delta));
      try {
        await api(`/rest/v1/products?id=eq.${p.id}`, { method: "PATCH", body: { stock: next }, prefer: "return=minimal" });
        p.stock = next;
        flash("Stock actualizado");
        renderAll();
      } catch { flash("No se pudo actualizar el stock."); }
    }
  });

  $("#np-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const editId = (fd.get("id") || "").trim();
    const prod = {
      name: fd.get("name").trim(),
      category: fd.get("category"),
      sku: (fd.get("sku") || "").trim(),
      stock: Math.max(0, Number(fd.get("stock") || 0)),
      min_stock: Math.max(0, Number(fd.get("min_stock") || 0)),
      cost_price: Number(fd.get("cost_price") || 0),
      sale_price: Number(fd.get("sale_price") || 0),
      active: true
    };
    try {
      if (editId) {
        const existing = products.find((x) => x.id === editId);
        if (!existing) return;
        await api(`/rest/v1/products?id=eq.${editId}`, { method: "PATCH", body: prod, prefer: "return=minimal" });
        Object.assign(existing, prod);
        flash("Producto actualizado");
      } else {
        const res = await api("/rest/v1/products", { method: "POST", body: prod, prefer: "return=representation" });
        const created = res[0];
        products.unshift(created);
        flash("Producto agregado");
      }
      e.target.reset();
      e.target.id.value = "";
      $("#new-product-modal").close();
      renderAll();
    } catch { flash("No se pudo guardar el producto."); }
  });

  $("#ps-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const prod = products.find((p) => p.id === fd.get("product_id"));
    if (!prod) return;
    const qty = Math.max(1, Number(fd.get("qty") || 1));
    if (qty > Number(prod.stock)) {
      flash(`Stock insuficiente (disponible: ${prod.stock})`);
      return;
    }
    const unitPrice = Number(fd.get("unit_price") || 0);
    const sale = {
      product_id: prod.id,
      lead_id: fd.get("lead_id") || null,
      qty,
      unit_price: unitPrice,
      total_amount: Number((qty * unitPrice).toFixed(2)),
      method: fd.get("method"),
      note: (fd.get("note") || "").trim(),
      sold_at: new Date().toISOString()
    };
    try {
      const nextStock = Number(prod.stock) - qty;
      const [created] = await api("/rest/v1/product_sales", { method: "POST", body: sale, prefer: "return=representation" });
      await api(`/rest/v1/products?id=eq.${prod.id}`, { method: "PATCH", body: { stock: nextStock }, prefer: "return=minimal" });
      productSales.unshift(created);
      prod.stock = nextStock;
      e.target.reset();
      $("#product-sale-modal").close();
      flash("Venta registrada");
      renderAll();
    } catch { flash("No se pudo registrar la venta."); }
  });
  /* ---------- Recordatorios y Notificaciones (8h / mañana) ---------- */
  function syncNotifButtons() {
    const ok = "Notification" in window;
    const perm = ok ? Notification.permission : "denied";
    const desk = $("#enable-notifs"), mob = $("#enable-notifs-mob");
    if (desk) {
      desk.textContent = !ok ? "🔕 No compatible" : perm === "granted" ? "🔔 Recordatorios activos" : perm === "denied" ? "🔕 Notifs bloqueadas" : "🔔 Activar recordatorios";
    }
    if (mob) {
      mob.textContent = perm === "granted" ? "🔔✓" : perm === "denied" ? "🔕" : "🔔";
    }
  }

  function checkReminders(manual = false) {
    const now = new Date();
    const curHour = now.getHours();
    const NOTIF_HOURS = [7, 12, 17];
    const inHourWindow = NOTIF_HOURS.includes(curHour);
    const alerts = [];

    leads.forEach((l) => {
      if (!l.appointment_at || ["cancelado", "no_asistio", "atendido"].includes(l.status)) return;
      const diffHours = (new Date(l.appointment_at) - now) / 3600000;
      const timeStr = fmtDate(l.appointment_at, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      if (diffHours > 0 && diffHours <= 8) {
        const hrs = Math.max(1, Math.round(diffHours));
        alerts.push({
          key: `8h_${localDateKey(now)}_${curHour}_${l.id}_${l.appointment_at}`,
          notifyNow: inHourWindow || manual,
          lead: l,
          title: `¡Cita en ${hrs} hora${hrs === 1 ? "" : "s"}!`,
          body: `${l.name} — ${l.service || "Cita"} (${timeStr})`,
          badge: `En ${hrs}h`
        });
      } else if (diffHours > 8 && diffHours <= 24) {
        alerts.push({
          key: `24h_${l.id}_${l.appointment_at}`,
          notifyNow: true,
          lead: l,
          title: "¡Cita mañana!",
          body: `${l.name} — ${l.service || "Cita"} (${timeStr})`,
          badge: "En 24h"
        });
      }
    });

    const box = $("#reminders-box");
    if (box) {
      box.hidden = alerts.length === 0;
      if (alerts.length) {
        $("#reminders-count").textContent = `${alerts.length} alerta${alerts.length === 1 ? "" : "s"}`;
        $("#reminders-list").innerHTML = alerts.map((a) => `
          <article class="inbox-card">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
              <strong>${esc(a.title)}</strong>
              <span class="badge-pill badge-ok">${esc(a.badge)}</span>
            </div>
            <div style="color:var(--muted)">${esc(a.body)}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto">
              <button class="btn btn--soft btn--sm" type="button" data-open-client="${esc(a.lead.id)}">Ver ficha</button>
              <a class="btn btn--primary btn--sm" href="${waHref(a.lead, "recordatorio")}" target="_blank" rel="noopener">Recordar por WA</a>
            </div>
          </article>`).join("");
      }
    }

    if (!("Notification" in window) || Notification.permission !== "granted") return;
    let sent = {};
    try { sent = JSON.parse(localStorage.getItem("sdbeauty_notifs_sent") || "{}"); } catch {}
    let fired = 0;
    alerts.forEach((a) => {
      if (!a.notifyNow || sent[a.key]) return;
      new Notification(a.title, { body: a.body, icon: "img/logo.webp", tag: a.key });
      sent[a.key] = Date.now();
      fired += 1;
    });
    if (fired) {
      try { localStorage.setItem("sdbeauty_notifs_sent", JSON.stringify(sent)); } catch {}
    } else if (manual) {
      new Notification("Recordatorios SDBeauty activos", {
        body: "Avisos a las 07:00, 12:00 y 17:00 (citas ≤ 8h) y 24h antes.",
        icon: "img/logo.webp",
        tag: "sdbeauty-test"
      });
    }
  }

  async function requestReminders() {
    if (!("Notification" in window)) {
      flash("Este navegador no soporta notificaciones.");
      return;
    }
    const perm = await Notification.requestPermission();
    syncNotifButtons();
    if (perm === "granted") {
      flash("Recordatorios activados");
      checkReminders(true);
    } else {
      flash("Permiso de notificaciones denegado en el navegador.");
    }
  }
  $("#enable-notifs")?.addEventListener("click", requestReminders);
  $("#enable-notifs-mob")?.addEventListener("click", requestReminders);
  syncNotifButtons();
  setInterval(() => { if (token) checkReminders(false); }, 60 * 1000);

  /* Restaurar sesión tras recargar la página */
  if (SUPABASE_READY) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (saved?.access_token) {
        token = saved.access_token;
        refreshToken = saved.refresh_token || null;
        showPanel();
        load();
      }
    } catch { clearSession(); }
  }
})();
