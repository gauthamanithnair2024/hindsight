"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "hindsight_selected_client_tag_id";

interface SelectedClientTagContextType {
  selectedClientTagId: string | null;
  setSelectedClientTagId: (id: string | null) => void;
}

const SelectedClientTagContext = createContext<SelectedClientTagContextType | undefined>(undefined);

export const useSelectedClientTag = () => {
  const ctx = useContext(SelectedClientTagContext);
  if (ctx === undefined) {
    throw new Error("useSelectedClientTag must be used within SelectedClientTagProvider");
  }
  return ctx;
};

interface SelectedClientTagProviderProps {
  children: React.ReactNode;
}

export const SelectedClientTagProvider = ({ children }: SelectedClientTagProviderProps) => {
  const { user } = useAuth();
  const [selectedClientTagId, setState] = useState<string | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored && stored !== "null" ? stored : null;
    } catch {
      return null;
    }
  });

  const setSelectedClientTagId = useCallback((id: string | null) => {
    setState(id);
    try {
      if (id) {
        localStorage.setItem(STORAGE_KEY, id);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  // Clear selection when user logs out (different user)
  useEffect(() => {
    if (!user?.id) setState(null);
  }, [user?.id]);

  const value: SelectedClientTagContextType = {
    selectedClientTagId,
    setSelectedClientTagId,
  };

  return (
    <SelectedClientTagContext.Provider value={value}>
      {children}
    </SelectedClientTagContext.Provider>
  );
};
