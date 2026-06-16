import { useEffect, useRef, useCallback } from "react";

const WS_BASE = import.meta.env.VITE_WS_URL || "ws://localhost/ws";

export default function useWebSocket(taskId, { onProgress, onDone, onError } = {}) {
  const wsRef = useRef(null);

  useEffect(() => {
    if (!taskId) return;

    const ws = new WebSocket(`${WS_BASE}/${taskId}`);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.event === "progress") onProgress?.(data);
      if (data.event === "done") { onDone?.(data.result); ws.close(); }
      if (data.event === "error") { onError?.(data.message); ws.close(); }
    };

    ws.onerror = () => onError?.("WebSocket connection error");

    return () => {
      ws.close();
    };
  }, [taskId]);

  const close = useCallback(() => wsRef.current?.close(), []);

  return { close };
}
