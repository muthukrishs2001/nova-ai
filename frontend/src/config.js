export const SERVER_URL = (
  import.meta.env.VITE_API_URL || "https://nova-ai-zocy.onrender.com"
).replace(/\/$/, "");

export const API_BASE = `${SERVER_URL}/api`;