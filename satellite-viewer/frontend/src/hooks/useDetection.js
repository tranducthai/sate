import { useState, useCallback } from "react";
import { triggerDetection } from "../services/customApi";
import useMapStore from "../store/mapStore";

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

  return { taskId, status, progress, startDetection, handleProgress, handleDone, handleError };
}
