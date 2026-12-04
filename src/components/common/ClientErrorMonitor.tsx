import { useEffect } from "react";
import { startClientErrorCapture } from "@/lib/client-error-logs";

/** Installs browser-side diagnostics once without rendering anything in the UI. */
export function ClientErrorMonitor() {
  useEffect(() => {
    startClientErrorCapture();
  }, []);

  return null;
}
