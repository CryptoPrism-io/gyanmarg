import { useCallback, useEffect, useState } from 'react';

import {
  getBundledCatalog,
  getCatalog,
  getCachedModule,
  getModule,
  isModuleCached,
  prefetchModule,
  type CatalogModule,
  type MobileModuleContent,
} from '@/src/services/content';

function findBundledModule(moduleId: string | undefined): CatalogModule | null {
  if (!moduleId) return null;
  return getBundledCatalog().modules.find((module) => module.id === moduleId) ?? null;
}

export function useModuleContent(moduleId: string | undefined) {
  const [catalogModule, setCatalogModule] = useState<CatalogModule | null>(() =>
    findBundledModule(moduleId),
  );
  const [module, setModule] = useState<MobileModuleContent | null>(null);
  const [loading, setLoading] = useState(Boolean(moduleId));
  const [error, setError] = useState<string | null>(null);
  const [isOfflineCopy, setIsOfflineCopy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(
    async (forceRefresh = false) => {
      if (!moduleId) {
        setLoading(false);
        setError('No module id was provided.');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const catalog = await getCatalog();
        const meta =
          catalog.modules.find((entry) => entry.id === moduleId) ??
          findBundledModule(moduleId);
        setCatalogModule(meta ?? null);

        if (meta && !meta.isAvailable) {
          setModule(null);
          setLoading(false);
          return;
        }

        const cached = await getCachedModule(moduleId);
        setIsOfflineCopy(Boolean(cached));

        const data = await getModule(moduleId, { forceRefresh });
        setModule(data);
        setIsOfflineCopy(await isModuleCached(moduleId));
      } catch (loadError) {
        const cached = await getCachedModule(moduleId);
        if (cached) {
          setModule(cached);
          setIsOfflineCopy(true);
        } else {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load this module.',
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [moduleId],
  );

  const downloadForOffline = useCallback(async () => {
    if (!moduleId) return false;
    setDownloading(true);
    try {
      await prefetchModule(moduleId);
      setIsOfflineCopy(true);
      return true;
    } finally {
      setDownloading(false);
    }
  }, [moduleId]);

  useEffect(() => {
    void load(false);
  }, [load]);

  return {
    catalogModule,
    module,
    loading,
    error,
    isOfflineCopy,
    downloading,
    downloadForOffline,
    reload: () => load(true),
  };
}
