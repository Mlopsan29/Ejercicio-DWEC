import { api } from "./api.js";

export const IncidenciasService = {
  // GET con filtrado combinado (params de Axios) y cancelación (AbortSignal)
  async listar({ query = "", estado = "", categoria = "" } = {}, signal) {
    const params = {};
    if (estado) params.estado = estado;
    if (categoria) params.categoria = categoria;

    const { data } = await api.get("/incidencias", { params, signal });

    // Filtrado por texto en cliente para compatibilidad con json-server v1
    // manteniendo la petición HTTP real cancelable con AbortController
    if (query) {
      const termino = query.toLowerCase();
      return data.filter(
        (inc) =>
          inc.titulo.toLowerCase().includes(termino) ||
          inc.categoria.toLowerCase().includes(termino),
      );
    }

    return data;
  },

  // POST para crear nueva incidencia
  async crear(formData) {
    const datos = {
      titulo: formData.get("titulo"),
      categoria: formData.get("categoria"),
      prioridad: formData.get("prioridad") || "Media",
      estado: "abierta",
      destacada: false,
      adjunto: formData.get("archivo")?.name || null,
    };

    const { data } = await api.post("/incidencias", datos);
    return data;
  },

  // PATCH genérico para actualización parcial (estado, prioridad, destacada)
  async actualizarParcial(id, cambios) {
    const { data } = await api.patch(`/incidencias/${id}`, cambios);
    return data;
  },

  // DELETE para eliminar el registro
  async eliminar(id) {
    const { data } = await api.delete(`/incidencias/${id}`);
    return data;
  },

  // Endpoint secundario opcional para métricas en paralelo con Promise.allSettled()
  async obtenerEstadoServicio() {
    const { data } = await api.get("/estado_servicio");
    return data;
  },
};
