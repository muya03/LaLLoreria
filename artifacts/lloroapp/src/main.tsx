import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerServiceWorker } from "./lib/push";

createRoot(document.getElementById("root")!).render(<App />);

// Habilita la caché offline y deja el service worker listo para las notificaciones
if (import.meta.env.PROD) {
  window.addEventListener("load", () => { void registerServiceWorker(); });
}
