'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { SiteBranding, DEFAULT_SITE_BRANDING, getSiteBranding, updateSiteBranding as apiUpdateBranding } from './supabaseClient';

interface BrandingContextType {
  branding: SiteBranding;
  updateBranding: (newBranding: Partial<SiteBranding>) => Promise<boolean>;
  refreshBranding: () => Promise<void>;
  isLoading: boolean;
}

const BrandingContext = createContext<BrandingContextType>({
  branding: DEFAULT_SITE_BRANDING,
  updateBranding: async () => false,
  refreshBranding: async () => {},
  isLoading: false,
});

const BRANDING_STORAGE_KEY = 'cricketmitra_site_branding';

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, setBranding] = useState<SiteBranding>(DEFAULT_SITE_BRANDING);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    const cached = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (cached) {
      try {
        setBranding({ ...DEFAULT_SITE_BRANDING, ...JSON.parse(cached) });
      } catch {
        // ignore parse error
      }
    }
  }, []);

  const refreshBranding = async () => {
    try {
      setIsLoading(true);
      const remote = await getSiteBranding();
      if (remote) {
        setBranding(remote);
        if (typeof window !== 'undefined') {
          localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(remote));
          applyHeadElements(remote);
        }
      }
    } catch (err) {
      console.warn('Error refreshing branding:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const applyHeadElements = (data: SiteBranding) => {
    if (typeof document === 'undefined') return;

    // Update Favicon dynamically if customized
    if (data.favicon_url) {
      const links = document.querySelectorAll("link[rel*='icon']");
      links.forEach((el) => {
        (el as HTMLLinkElement).href = data.favicon_url;
      });
    }
  };

  const updateBranding = async (newBranding: Partial<SiteBranding>): Promise<boolean> => {
    const updated = { ...branding, ...newBranding };
    setBranding(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(updated));
      applyHeadElements(updated);
      window.dispatchEvent(new Event('branding_updated'));
    }
    const success = await apiUpdateBranding(newBranding);
    return success;
  };

  useEffect(() => {
    refreshBranding();

    const handleStorageChange = () => {
      const cached = localStorage.getItem(BRANDING_STORAGE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setBranding(parsed);
          applyHeadElements(parsed);
        } catch (err) {
          console.warn('[branding] ignored invalid cached branding', err instanceof Error ? err.message : 'parse error');
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('branding_updated', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('branding_updated', handleStorageChange);
    };
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, updateBranding, refreshBranding, isLoading }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useSiteBranding() {
  return useContext(BrandingContext);
}
