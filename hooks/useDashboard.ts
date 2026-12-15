"use client";

import { useEffect, useState } from "react";
import { getDashboardData } from "@/lib/frontend-api";
import type { DashboardData } from "@/types/frontend";

export function useDashboard() {
  const [data, setData] = useState<DashboardData>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getDashboardData(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setError("");
    setAttempt((n) => n + 1);
  }
  return { data, error, retry };
}
