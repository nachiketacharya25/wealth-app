import { setConsoleFunction } from "three";

/**
 * @react-three/fiber 9 (the current stable) still creates a THREE.Clock for every canvas, and
 * three r183+ reports that class as deprecated each time. The notice is about R3F internals,
 * not this app, and goes away with R3F 10, so drop exactly that message through three's
 * official console hook. Every other three.js message passes through unchanged.
 */
setConsoleFunction((type: "log" | "warn" | "error", message: string, ...params: unknown[]) => {
  if (type === "warn" && message.startsWith("THREE.Clock: This module has been deprecated")) return;
  console[type](message, ...params);
});
