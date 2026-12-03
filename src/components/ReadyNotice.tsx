import { useEffect, useRef } from "react";
import { useToast } from "../contexts/ToastContext";
import { useSim } from "../contexts/SimContext";

const KEY = "xer0byte-ready-shown";

/**
 * One short confirmation the moment the interface appears, so the person
 * knows the software finished starting and what to do next. Shown once per
 * browser session, never again on a page change.
 */
export default function ReadyNotice() {
  const { notify } = useToast();
  const { processes } = useSim();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    let seen = true;
    try {
      seen = window.sessionStorage.getItem(KEY) === "1";
      window.sessionStorage.setItem(KEY, "1");
    } catch {
      // storage blocked: still show it, it is only a nicety
    }
    if (seen) return;

    const count = processes.length;
    notify("Xer0byte is ready", {
      detail:
        count > 0
          ? `${count} process${count === 1 ? "" : "es"} already loaded. Open the simulator to run them.`
          : "Start by adding a process, then run a simulation. Every action reports back here.",
      tone: "info",
      vibrate: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
