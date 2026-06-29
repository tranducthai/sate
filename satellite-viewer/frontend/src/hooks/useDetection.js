import { useState, useCallback } from "react";
import { triggerDetection, triggerDetectionFromImage } from "../services/customApi";
import useMapStore from "../store/mapStore";

// Crop map canvas to AOI bbox and resize to 640×640
async function captureAOI(mapRef, bbox) {
  const canvas = mapRef.getCanvas();
  const dpr = window.devicePixelRatio || 1;
  const [w, s, e, n] = bbox;
  const sw = mapRef.project([w, s]);
  const ne = mapRef.project([e, n]);
  const x0 = Math.round(Math.min(sw.x, ne.x));
  const y0 = Math.round(Math.min(sw.y, ne.y));
  const x1 = Math.round(Math.max(sw.x, ne.x));
  const y1 = Math.round(Math.max(sw.y, ne.y));
  const off = document.createElement("canvas");
  off.width = 640;
  off.height = 640;
  off.getContext("2d").drawImage(
    canvas,
    x0 * dpr, y0 * dpr, (x1 - x0) * dpr, (y1 - y0) * dpr,
    0, 0, 640, 640,
  );
  return new Promise((resolve, reject) => {
    off.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Không thể chụp ảnh bản đồ (lỗi CORS). Thử tải lại trang."));
      } else {
        resolve(blob);
      }
    }, "image/png");
  });
}

export default function useDetection() {
  const [taskId, setTaskId] = useState(null);
  const [status, setStatus] = useState(null); // queued | running | done | error
  const [progress, setProgress] = useState(0);

  const { addTask, updateTask, setDetectionResult } = useMapStore();

  const startDetection = useCallback(async (cogUrl, bbox) => {
    setStatus("queued");
    setProgress(0);
    try {
      const { task_id } = await triggerDetection({ cogUrl, bbox });
      setTaskId(task_id);
      addTask({ task_id, type: "detection", status: "queued", progress: 0 });
      return task_id;
    } catch (err) {
      setStatus("error");
      throw err;
    }
  }, [addTask]);

  const handleProgress = useCallback((data) => {
    setStatus("running");
    setProgress(data.percent || 0);
    updateTask(taskId, { status: "running", progress: data.percent || 0 });
  }, [taskId, updateTask]);

  const handleDone = useCallback((result) => {
    setStatus("done");
    setProgress(100);
    setDetectionResult(result);
    updateTask(taskId, { status: "done", progress: 100 });
  }, [taskId, setDetectionResult, updateTask]);

  const handleError = useCallback((msg) => {
    setStatus("error");
    updateTask(taskId, { status: "error", message: msg });
  }, [taskId, updateTask]);

  const startDetectionFromMap = useCallback(async (mapRef, bbox) => {
    setStatus("queued");
    setProgress(0);
    try {
      const blob = await captureAOI(mapRef, bbox);
      const { task_id } = await triggerDetectionFromImage(blob, bbox);
      setTaskId(task_id);
      addTask({ task_id, type: "detection", status: "queued", progress: 0 });
      return task_id;
    } catch (err) {
      setStatus("error");
      throw err;
    }
  }, [addTask]);

  return { taskId, status, progress, startDetection, startDetectionFromMap, handleProgress, handleDone, handleError };
}
