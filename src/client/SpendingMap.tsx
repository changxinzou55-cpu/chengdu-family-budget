import { useCallback, useEffect, useRef, useState } from "react";
import type { Dashboard } from "../shared/domain";

export function SpendingMap({ householdId, dashboard }: { householdId: string; dashboard: Dashboard }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(880);
  const { month, budgetCents, totalCents } = dashboard;

  const syncLedger = useCallback(() => {
    frame.current?.contentWindow?.postMessage({
      type: "rongcheng-map:ledger",
      householdId,
      month,
      budgetCents,
      spentCents: totalCents,
    }, window.location.origin);
  }, [householdId, month, budgetCents, totalCents]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "rongcheng-map:ready") syncLedger();
      if (event.data?.type === "rongcheng-map:height" && Number.isFinite(event.data.height)) {
        setHeight(Math.min(3200, Math.max(500, Math.ceil(event.data.height))));
      }
    }
    window.addEventListener("message", handleMessage);
    syncLedger();
    return () => window.removeEventListener("message", handleMessage);
  }, [syncLedger]);

  return (
    <iframe
      ref={frame}
      className="spending-map-frame"
      title="附近商家、价格与预算计划"
      src="/spending-map/index.html"
      allow="geolocation 'self'"
      onLoad={syncLedger}
      style={{ height }}
    />
  );
}
