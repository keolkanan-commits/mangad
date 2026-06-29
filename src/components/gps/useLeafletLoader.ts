import { useState, useEffect } from 'react';

/**
 * Dynamically injects Leaflet and Leaflet.markercluster CDN bundles into document context.
 * Bypasses bundle constraints, ensuring robust React 19 visual performance without npm conflicts.
 */
export function useLeafletLoader() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if already injected and fully initialized
    if ((window as any).L && (window as any).L.markerClusterGroup) {
      setIsReady(true);
      return;
    }

    const injectStylesAndScripts = async () => {
      try {
        // 1. Inject Leaflet base stylesheet
        if (!document.getElementById('leaflet-css')) {
          const lCss = document.createElement('link');
          lCss.id = 'leaflet-css';
          lCss.rel = 'stylesheet';
          lCss.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
          document.head.appendChild(lCss);
        }

        // 2. Inject Leaflet.markercluster stylesheet
        if (!document.getElementById('leaflet-cluster-css')) {
          const cCss = document.createElement('link');
          cCss.id = 'leaflet-cluster-css';
          cCss.rel = 'stylesheet';
          cCss.href = 'https://unpkg.com/leaflet.markercluster@1.4.1/dist/MarkerCluster.css';
          document.head.appendChild(cCss);

          const cThemeCss = document.createElement('link');
          cThemeCss.id = 'leaflet-cluster-theme-css';
          cThemeCss.rel = 'stylesheet';
          cThemeCss.href = 'https://unpkg.com/leaflet.markercluster@1.4.1/dist/MarkerCluster.Default.css';
          document.head.appendChild(cThemeCss);
        }

        // Helper: safe wrapper to load scripts sequentially
        const loadScript = (id: string, src: string): Promise<void> => {
          return new Promise((resolve, reject) => {
            if (document.getElementById(id)) {
              if ((window as any).L) resolve();
              const timer = setInterval(() => {
                if ((window as any).L) {
                  clearInterval(timer);
                  resolve();
                }
              }, 100);
              return;
            }

            const script = document.createElement('script');
            script.id = id;
            script.src = src;
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
            document.body.appendChild(script);
          });
        };

        // 3. Load Leaflet core bundle
        await loadScript('leaflet-js', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');

        // 4. Load Leaflet Marker Cluster bundle
        await loadScript('leaflet-cluster-js', 'https://unpkg.com/leaflet.markercluster@1.4.1/dist/leaflet.markercluster.js');

        setIsReady(true);
      } catch (err: any) {
        console.error('[Leaflet Dynamic Loader] CDN injection timeout:', err);
        setError(err?.message || 'Failed loading maps modules');
      }
    };

    injectStylesAndScripts();
  }, []);

  return { isReady, error };
}
