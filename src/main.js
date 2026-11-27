import axios from "https://esm.sh/axios@1.7.9";
import { IncidenciasService } from "./services/incidenciasService.js";
import {
  pintarIncidencias,
  pintarLoading,
  pintarError,
  pintarMetricas,
  mostrarToast,
} from "./ui/renderIncidencias.js";

// Guardia inicial: si no existe token JWT, redirigir a login.html
const token =
  sessionStorage.getItem("auth_token") || localStorage.getItem("auth_token");
if (!token) {
  window.location.href = "./login.html";
}

const grid = document.querySelector("#grid");
const panelMetricas = document.querySelector("#panelMetricas");
const form = document.querySelector("#formIncidencia");
const btnCrear = document.querySelector("#btnCrear");
const inputBuscar = document.querySelector("#inputBuscar");
const filtroEstado = document.querySelector("#filtroEstado");
const filtroCategoria = document.querySelector("#filtroCategoria");
const btnExportar = document.querySelector("#btnExportar");
const btnSimular401 = document.querySelector("#btnSimular401");
const btnLogout = document.querySelector("#btnLogout");

let controladorBusqueda = null;
let incidenciasActuales = [];

function debounce(fn, espera = 350) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), espera);
  };
}

function obtenerFiltrosActuales() {
  return {
    query: inputBuscar.value.trim(),
    estado: filtroEstado.value,
    categoria: filtroCategoria.value,
  };
}

// Carga principal + métricas en paralelo con Promise.allSettled()
async function cargarTodo() {
  if (controladorBusqueda) controladorBusqueda.abort();
  controladorBusqueda = new AbortController();

  pintarLoading(grid);

  const filtros = obtenerFiltrosActuales();

  const [resIncidencias, resServicio] = await Promise.allSettled([
    IncidenciasService.listar(filtros, controladorBusqueda.signal),
    IncidenciasService.obtenerEstadoServicio(),
  ]);

  // Si la petición fue cancelada por AbortController al escribir rápido, salimos sin pintar error
  if (
    resIncidencias.status === "rejected" &&
    (axios.isCancel(resIncidencias.reason) ||
      resIncidencias.reason?.name === "CanceledError")
  ) {
    return;
  }

  // Si falla el listado principal, mostramos estado Error con botón de reintento
  if (resIncidencias.status === "rejected") {
    const msg =
      resIncidencias.reason?.message || "No se pudo conectar con el servidor";
    pintarError(grid, msg);
    return;
  }

  // Éxito en listado principal (independientemente de si el servicio secundario falló)
  incidenciasActuales = resIncidencias.value;
  pintarIncidencias(grid, incidenciasActuales);

  const total = incidenciasActuales.length;
  const abiertas = incidenciasActuales.filter(
    (i) => i.estado === "abierta",
  ).length;
  const cerradas = incidenciasActuales.filter(
    (i) => i.estado === "cerrada",
  ).length;
  const servicio =
    resServicio.status === "fulfilled" ? resServicio.value : null;

  pintarMetricas(panelMetricas, { total, abiertas, cerradas, servicio });
}

// 1. Alta de incidencia
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  btnCrear.disabled = true;
  btnCrear.textContent = "Guardando...";

  try {
    const formData = new FormData(form);
    await IncidenciasService.crear(formData);
    form.reset();
    mostrarToast("✅ Incidencia registrada correctamente");
    await cargarTodo();
  } catch (err) {
    mostrarToast(`❌ ${err.message}`, true);
  } finally {
    btnCrear.disabled = false;
    btnCrear.textContent = "Registrar";
  }
});

// 2. Búsqueda con Debounce (350 ms) + Filtros combinados
const buscarConRetraso = debounce(() => cargarTodo(), 350);
inputBuscar.addEventListener("input", buscarConRetraso);
filtroEstado.addEventListener("change", cargarTodo);
filtroCategoria.addEventListener("change", cargarTodo);

// 3. Delegación de eventos en el grid (Clicks: destacar, cerrar, borrar, reintentar)
grid.addEventListener("click", async (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton) return;

  const { accion, id } = boton.dataset;

  if (accion === "reintentar") {
    await cargarTodo();
    return;
  }

  if (accion === "cerrar") {
    try {
      await IncidenciasService.actualizarParcial(id, { estado: "cerrada" });
      mostrarToast("✔ Incidencia cerrada");
      await cargarTodo();
    } catch (err) {
      mostrarToast(`❌ ${err.message}`, true);
    }
    return;
  }

  if (accion === "borrar") {
    try {
      await IncidenciasService.eliminar(id);
      incidenciasActuales = incidenciasActuales.filter(
        (item) => String(item.id) !== String(id),
      );
      pintarIncidencias(grid, incidenciasActuales);
      mostrarToast("🗑️ Incidencia eliminada");
    } catch (err) {
      mostrarToast(`❌ ${err.message}`, true);
    }
    return;
  }

  // Optimistic UI + Rollback al destacar/quitar destacado
  if (accion === "destacar") {
    const index = incidenciasActuales.findIndex(
      (item) => String(item.id) === String(id),
    );
    if (index === -1) return;

    const estadoPrevio = Boolean(incidenciasActuales[index].destacada);
    const nuevoEstado = !estadoPrevio;

    // 1. Actualización optimista inmediata en memoria y DOM
    incidenciasActuales[index] = {
      ...incidenciasActuales[index],
      destacada: nuevoEstado,
    };
    pintarIncidencias(grid, incidenciasActuales);

    try {
      // 2. Petición PATCH real al servidor
      await IncidenciasService.actualizarParcial(id, {
        destacada: nuevoEstado,
      });
    } catch (err) {
      // 3. Rollback si falla la red o el servidor
      incidenciasActuales[index] = {
        ...incidenciasActuales[index],
        destacada: estadoPrevio,
      };
      pintarIncidencias(grid, incidenciasActuales);
      mostrarToast(
        "⚠️ Error al guardar destacado. Se ha revertido el cambio.",
        true,
      );
    }
  }
});

// 4. Delegación de eventos en el grid (Change: cambio de prioridad con Optimistic UI + Rollback)
grid.addEventListener("change", async (e) => {
  const select = e.target.closest('select[data-accion="prioridad"]');
  if (!select) return;

  const { id } = select.dataset;
  const nuevaPrioridad = select.value;
  const index = incidenciasActuales.findIndex(
    (item) => String(item.id) === String(id),
  );
  if (index === -1) return;

  const prioridadPrevia = incidenciasActuales[index].prioridad || "Media";

  // 1. Actualización optimista inmediata en el DOM
  incidenciasActuales[index] = {
    ...incidenciasActuales[index],
    prioridad: nuevaPrioridad,
  };
  pintarIncidencias(grid, incidenciasActuales);

  try {
    // 2. Petición PATCH al servidor
    await IncidenciasService.actualizarParcial(id, {
      prioridad: nuevaPrioridad,
    });
    mostrarToast(`Prioridad actualizada a ${nuevaPrioridad}`);
  } catch (err) {
    // 3. Rollback al estado previo si falla
    incidenciasActuales[index] = {
      ...incidenciasActuales[index],
      prioridad: prioridadPrevia,
    };
    pintarIncidencias(grid, incidenciasActuales);
    mostrarToast(
      "⚠️ No se pudo actualizar la prioridad. Cambio revertido.",
      true,
    );
  }
});

// 5. Exportación dinámica con Blob y liberación con URL.revokeObjectURL()
btnExportar.addEventListener("click", () => {
  if (!incidenciasActuales.length) {
    mostrarToast("No hay incidencias filtradas para exportar", true);
    return;
  }

  const cabeceras = [
    "ID",
    "Titulo",
    "Categoria",
    "Estado",
    "Prioridad",
    "Destacada",
    "Adjunto",
  ];
  const filas = incidenciasActuales.map((inc) => [
    inc.id,
    `"${String(inc.titulo).replace(/"/g, '""')}"`,
    inc.categoria,
    inc.estado,
    inc.prioridad || "Media",
    inc.destacada ? "Si" : "No",
    inc.adjunto || "",
  ]);

  const contenidoCsv =
    "\uFEFF" +
    [cabeceras.join(";"), ...filas.map((f) => f.join(";"))].join("\n");
  const blob = new Blob([contenidoCsv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `informe_incidencias_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();

  // Liberación inmediata de memoria
  URL.revokeObjectURL(url);
  mostrarToast("📥 Informe CSV descargado");
});

// 6. Botón de prueba para disparar el interceptor 401
btnSimular401.addEventListener("click", async () => {
  try {
    // Llamamos a un endpoint inexistente o simulamos respuesta 401 pasando por el interceptor
    const { api } = await import("./services/api.js");
    await api.get("/incidencias", {
      adapter: () =>
        Promise.reject({
          response: { status: 401, statusText: "Unauthorized" },
        }),
    });
  } catch (_) {
    // El interceptor de api.js ya limpia el storage y redirige a login.html
  }
});

btnLogout.addEventListener("click", () => {
  sessionStorage.removeItem("auth_token");
  localStorage.removeItem("auth_token");
  window.location.href = "./login.html";
});

// Arranque inicial
cargarTodo();
