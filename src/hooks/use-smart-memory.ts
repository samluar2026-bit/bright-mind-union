import { useCallback, useEffect, useState } from "react";
import { recordClientMemoryDiagnostic } from "@/lib/client-error-logs";
import {
  deleteAllSmartMemories,
  deleteSmartMemory,
  getSmartMemorySnapshot,
  setSmartMemoryEnabled,
  subscribeToSmartMemory,
  type SmartMemory,
} from "@/lib/smart-memory";

export function useSmartMemory(userId?: string) {
  const [enabled, setEnabledState] = useState(false);
  const [memories, setMemories] = useState<SmartMemory[]>([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!userId) {
      setEnabledState(false);
      setMemories([]);
      setLoading(false);
      return;
    }
    try {
      const snapshot = await getSmartMemorySnapshot(userId);
      setEnabledState(snapshot.enabled);
      setMemories(snapshot.memories);
      setError("");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "No se pudo leer la memoria en Cloud.";
      setError("No se pudo cargar tu memoria desde Lovable Cloud.");
      recordClientMemoryDiagnostic({
        operation: "Cargar memoria de Cloud",
        level: "error",
        message,
        reason: "Cloud no pudo leer el ajuste o los recuerdos de esta cuenta.",
        code: "CLOUD_MEMORY_READ_FAILED",
      });
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    setLoading(Boolean(userId));
    void refresh();
    if (!userId) return;
    return subscribeToSmartMemory(userId, () => void refresh());
  }, [userId, refresh]);

  const runWrite = useCallback(async (operation: string, action: () => Promise<void>) => {
    if (!userId) {
      setError("No se pudo identificar la cuenta activa.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await action();
      await refresh();
      recordClientMemoryDiagnostic({
        operation,
        level: "info",
        message: operation + " correctamente en Lovable Cloud.",
        code: "CLOUD_MEMORY_WRITE_OK",
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Error desconocido de Cloud.";
      setError("No se pudo guardar el cambio en Lovable Cloud.");
      recordClientMemoryDiagnostic({
        operation,
        level: "error",
        message,
        reason: "Cloud rechazó la operación o la conexión se interrumpió.",
        code: "CLOUD_MEMORY_WRITE_FAILED",
      });
    } finally {
      setSaving(false);
    }
  }, [userId, refresh]);

  const setEnabled = useCallback((next: boolean) => runWrite("Cambiar ajuste de memoria", async () => {
    await setSmartMemoryEnabled(userId!, next);
  }), [runWrite, userId]);

  const removeMemory = useCallback((id: string) => runWrite("Borrar recuerdo", async () => {
    await deleteSmartMemory(userId!, id);
  }), [runWrite, userId]);

  const clearMemories = useCallback(() => runWrite("Borrar todos los recuerdos", async () => {
    await deleteAllSmartMemories(userId!);
  }), [runWrite, userId]);

  return { enabled, memories, loading, saving, error, setEnabled, deleteMemory: removeMemory, deleteAll: clearMemories, refresh };
}
