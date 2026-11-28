import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { aplicarMarca } from "@/lib/brand";
import "./index.css";

aplicarMarca();

createRoot(document.getElementById("root")!).render(<App />);
