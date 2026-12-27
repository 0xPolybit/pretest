import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { restoreWorkspace } from "./lib/settings";
import "./styles.css";
import { ToastProvider } from "./ui/toast";
import { TooltipProvider } from "./ui/tooltip";

// The first document must load the source for the restored language.
await restoreWorkspace().catch(console.error);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TooltipProvider delay={500}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </TooltipProvider>
  </StrictMode>,
);
