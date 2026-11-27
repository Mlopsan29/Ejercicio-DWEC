import axios from "https://esm.sh/axios@1.7.9";

export const api = axios.create({
  baseURL: "http://localhost:3000",
  timeout: 5000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor de petición: inyecta automáticamente Authorization: Bearer <token>
api.interceptors.request.use(
  (config) => {
    const token =
      sessionStorage.getItem("auth_token") ||
      localStorage.getItem("auth_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Interceptor de respuesta: captura 401 Unauthorized, limpia sesión y redirige a login.html
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      sessionStorage.removeItem("auth_token");
      localStorage.removeItem("auth_token");
      window.location.href = "./login.html?expired=1";
    }
    return Promise.reject(error);
  },
);
