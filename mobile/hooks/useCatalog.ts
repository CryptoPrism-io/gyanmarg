import { useCallback, useEffect, useState } from 'react';

import {
  getBundledCatalog,
  getCatalog,
  type MobileCatalog,
} from '@/src/services/content';

export function useCatalog() {
  const [catalog, setCatalog] = useState<MobileCatalog>(() => getBundledCatalog());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(async (forceRefresh = false) => {
    setIsRefreshing(true);
    try {
      const next = await getCatalog({ forceRefresh });
      setCatalog(next);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  return { catalog, isRefreshing, refresh };
}
