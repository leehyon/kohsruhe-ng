/// <reference types="vite/client" />

type Position = [number, number];

interface Marker {
  on(event: 'click', select: () => void): void;
  setTop(top: boolean): void;
}

export interface TravelMap {
  add(markers: Marker[]): void;
  remove(markers: Marker[]): void;
  on(event: 'complete' | 'error', handler: () => void): void;
  setFitView(markers: Marker[], immediately: boolean, padding: number[]): void;
  setCenter(center: Position): void;
  setZoomAndCenter(zoom: number, center: Position): void;
  setMapStyle(style: string): void;
  zoomIn(): void;
  zoomOut(): void;
  destroy(): void;
}

interface AMapSDK {
  Map: new (container: HTMLElement, options: {
    viewMode: '2D'; mapStyle: string; resizeEnable: boolean;
  }) => TravelMap;
  Marker: new (options: {
    position: Position; content: HTMLElement; anchor: 'center'; title: string;
  }) => Marker;
}

declare global {
  interface Window {
    _AMapSecurityConfig?: { serviceHost: string };
    AMap?: AMapSDK;
    footprintsMapReady?: () => void;
  }
}

export const mapKey = import.meta.env.VITE_AMAP_KEY?.trim() || undefined;
let pending: Promise<AMapSDK> | undefined;

export function loadAMap(): Promise<AMapSDK> {
  if (pending) return pending;
  pending = new Promise<AMapSDK>((resolve, reject) => {
    window._AMapSecurityConfig = { serviceHost: `${location.origin}/_AMapService` };
    const script = document.createElement('script');
    const timeout = window.setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      delete window.footprintsMapReady;
      reject(new Error('AMap SDK unavailable'));
    }
    window.footprintsMapReady = () => {
      if (!window.AMap) return fail();
      clearTimeout(timeout);
      delete window.footprintsMapReady;
      resolve(window.AMap);
    };
    script.onerror = fail;
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(mapKey)}&callback=footprintsMapReady`;
    document.head.append(script);
  }).catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
