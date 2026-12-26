
import axios from "axios";

const API = axios.create({
  baseURL: "https://matchpulse-xn7v.onrender.com",
  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach JWT token
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const testBackendConnection = async () => {
  const response = await API.get("/api/test");
  return response.data;
};

export const testProtectedAPI = async () => {
  const response = await API.get("/api/protected");
  return response.data;
};

export default API;
