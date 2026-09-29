"use client";
import { createContext, useContext } from "react";

export interface ShellApi {
  openPalette: () => void;
  openAssistant: (question?: string) => void;
  openAddAsset: () => void;
}

export const ShellContext = createContext<ShellApi>({ openPalette: () => {}, openAssistant: () => {}, openAddAsset: () => {} });
export const useShell = () => useContext(ShellContext);
