export function pintarLoading(contenedor) {
  contenedor.innerHTML = `
    <div class="skeleton"></div>
    <div class="skeleton"></div>
    <div class="skeleton"></div>
  `;
}

export function pintarError(contenedor, mensaje) {
  contenedor.innerHTML = `
    <div class="estado-msg" style="color: #b91c1c; border-color: #fca5a5;">
      ❌ <strong>Error de conexión:</strong> ${mensaje} <br><br>
      <button type="button" data-accion="reintentar">🔄 Reintentar</button>
    </div>
  `;
}

export function pintarMetricas(
  contenedor,
  { total = 0, abiertas = 0, cerradas = 0, servicio = null },
) {
  const estadoApiHtml = servicio
    ? `<span style="color:#16a34a;">🟢 ${servicio.servidor} (${servicio.latenciaMs}ms)</span>`
    : `<span style="color:#d97706;">🟡 Servicio secundario no disponible</span>`;

  contenedor.innerHTML = `
    <div class="metrica-card">
      <span class="metrica-titulo">Total Incidencias</span>
      <span class="metrica-valor">${total}</span>
    </div>
    <div class="metrica-card">
      <span class="metrica-titulo">Abiertas</span>
      <span class="metrica-valor" style="color:#2563eb;">${abiertas}</span>
    </div>
    <div class="metrica-card">
      <span class="metrica-titulo">Cerradas</span>
      <span class="metrica-valor" style="color:#16a34a;">${cerradas}</span>
    </div>
    <div class="metrica-card">
      <span class="metrica-titulo">Estado Sistema</span>
      <span class="metrica-valor" style="font-size:15px;">${estadoApiHtml}</span>
    </div>
  `;
}

export function pintarIncidencias(contenedor, lista) {
  // Estado Empty
  if (!lista.length) {
    contenedor.innerHTML = `
      <div class="estado-msg">
        📭 No se encontraron incidencias con los filtros actuales.
      </div>
    `;
    return;
  }

  // Estado Success
  contenedor.innerHTML = lista
    .map((inc) => {
      const prioridad = inc.prioridad || "Media";
      const destacada = Boolean(inc.destacada);

      return `
      <article class="card ${inc.estado === "cerrada" ? "cerrada" : ""} ${destacada ? "destacada" : ""}" data-id="${inc.id}">
        <div class="card-header">
          <span class="badge">${inc.categoria}</span>
          <span class="badge prio-${prioridad}" data-badge-prioridad>${prioridad}</span>
        </div>

        <h4>${destacada ? "⭐ " : ""}${inc.titulo}</h4>
        <p><small>Estado: <strong>${inc.estado.toUpperCase()}</strong></small></p>
        ${inc.adjunto ? `<p><small>📎 Adjunto: ${inc.adjunto}</small></p>` : ""}

        <div class="acciones">
          <select data-accion="prioridad" data-id="${inc.id}" aria-label="Cambiar prioridad">
            <option value="Baja" ${prioridad === "Baja" ? "selected" : ""}>Baja</option>
            <option value="Media" ${prioridad === "Media" ? "selected" : ""}>Media</option>
            <option value="Alta" ${prioridad === "Alta" ? "selected" : ""}>Alta</option>
          </select>

          <button
            type="button"
            class="btn-destacar ${destacada ? "activa" : ""}"
            data-accion="destacar"
            data-id="${inc.id}"
            title="Destacar incidencia"
          >
            ${destacada ? "★" : "☆"}
          </button>

          ${
            inc.estado !== "cerrada"
              ? `<button type="button" class="btn-cerrar" data-accion="cerrar" data-id="${inc.id}">✔ Cerrar</button>`
              : ""
          }

          <button type="button" class="btn-borrar" data-accion="borrar" data-id="${inc.id}" title="Eliminar">🗑️</button>
        </div>
      </article>
    `;
    })
    .join("");
}

export function mostrarToast(mensaje, esError = false) {
  const toast = document.querySelector("#toast");
  toast.textContent = mensaje;
  toast.className = `toast ${esError ? "error" : ""}`;
  toast.style.display = "block";

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.display = "none";
  }, 3500);
}
