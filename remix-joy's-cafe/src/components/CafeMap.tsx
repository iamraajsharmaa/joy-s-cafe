import { useContext, useEffect, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  APIProviderContext,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';

const JOYS_CAFE_COORDS = { lat: 28.5406295, lng: 77.1851131 };

interface CafeMapProps {
  cafeName: string;
  googleMapsUrl: string;
  openingHours: string;
}

type MarkerMode = 'pending' | 'advanced' | 'fallback';

function CafeLocationCard({
  cafeName,
  googleMapsUrl,
  openingHours,
}: CafeMapProps) {
  return (
    <div className="w-full h-[360px] rounded-xl border border-[#711B2B]/15 bg-[#FAF2E8] flex flex-col items-center justify-center p-6 text-center">
      <MapPin className="w-8 h-8 text-[#711B2B] mb-3" />
      <p className="font-display text-xl font-semibold text-[#292323]">{cafeName}</p>
      <p className="text-sm text-[#292323]/70 mt-1 font-mono-num">
        28.5406° N, 77.1851° E
      </p>
      <p className="text-xs text-[#292323]/70 mt-2 max-w-sm">{openingHours}</p>
      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#711B2B] text-white text-sm font-semibold hover:bg-[#4B101C] transition-colors"
      >
        <Navigation className="w-4 h-4" />
        Get Directions
      </a>
    </div>
  );
}

function CafeInfoContent({
  cafeName,
  googleMapsUrl,
  openingHours,
}: CafeMapProps) {
  return (
    <div className="p-1 text-[#292323]">
      <p className="font-semibold text-sm text-[#711B2B]">{cafeName}</p>
      <p className="text-xs text-[#292323]/80 mt-0.5">{openingHours}</p>
      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-[#711B2B] hover:underline"
      >
        Get Directions
      </a>
    </div>
  );
}

/**
 * Custom OverlayView pin rendered when no Cloud Console Map ID is configured.
 * Avoids `DEMO_MAP_ID` config requests (which trigger `mapConfigs:batchGet` failures)
 * and avoids the deprecated `google.maps.Marker` class.
 */
interface GoogleOverlayProjection {
  fromLatLngToDivPixel(latLng: unknown): { x: number; y: number } | null;
}

interface GoogleOverlayViewInstance {
  getPanes(): { overlayMouseTarget: HTMLElement } | null | undefined;
  getProjection(): GoogleOverlayProjection | null | undefined;
  setMap(map: unknown): void;
  onAdd?(): void;
  draw?(): void;
  onRemove?(): void;
}

interface GoogleMapsGlobal {
  maps?: {
    OverlayView?: new () => GoogleOverlayViewInstance;
    LatLng?: new (lat: number, lng: number) => unknown;
  };
}

function CustomOverlayPin({
  cafeName,
  googleMapsUrl,
  openingHours,
}: CafeMapProps) {
  const map = useMap();
  const [infoOpen, setInfoOpen] = useState(true);

  useEffect(() => {
    const g = (window as unknown as { google?: GoogleMapsGlobal }).google;
    const OverlayBase = g?.maps?.OverlayView;
    const LatLngCtor = g?.maps?.LatLng;
    if (!map || !OverlayBase || !LatLngCtor) return;

    class CafePinOverlay extends OverlayBase {
      private container: HTMLButtonElement | null = null;

      onAdd() {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('aria-label', `${cafeName} location pin`);
        btn.style.position = 'absolute';
        btn.style.transform = 'translate(-50%, -100%)';
        btn.style.cursor = 'pointer';
        btn.style.background = 'transparent';
        btn.style.border = 'none';
        btn.style.padding = '0';
        btn.innerHTML = `
          <svg width="36" height="44" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M18 2C9.163 2 2 9.163 2 18c0 11.2 14.2 22.8 15.1 23.5a1.45 1.45 0 0 0 1.8 0C19.8 40.8 34 29.2 34 18 34 9.163 26.837 2 18 2Z" fill="#711B2B" stroke="#4B101C" stroke-width="2.5"/>
            <circle cx="18" cy="17" r="6.5" fill="#FFF5E9"/>
            <circle cx="18" cy="17" r="3" fill="#C7A36A"/>
          </svg>
        `;
        btn.addEventListener('click', () => {
          setInfoOpen(true);
        });
        this.container = btn;
        const panes = this.getPanes();
        panes?.overlayMouseTarget.appendChild(btn);
      }

      draw() {
        if (!this.container || !LatLngCtor) return;
        const projection = this.getProjection();
        if (!projection) return;
        const point = projection.fromLatLngToDivPixel(
          new LatLngCtor(JOYS_CAFE_COORDS.lat, JOYS_CAFE_COORDS.lng),
        );
        if (point) {
          this.container.style.left = `${point.x}px`;
          this.container.style.top = `${point.y}px`;
        }
      }

      onRemove() {
        if (this.container) {
          this.container.remove();
          this.container = null;
        }
      }
    }

    const overlay = new CafePinOverlay();
    overlay.setMap(map);

    return () => {
      overlay.setMap(null);
    };
  }, [map, cafeName]);

  if (!infoOpen) return null;

  return (
    <InfoWindow
      position={JOYS_CAFE_COORDS}
      pixelOffset={[0, -40]}
      maxWidth={240}
      onCloseClick={() => setInfoOpen(false)}
    >
      <CafeInfoContent
        cafeName={cafeName}
        googleMapsUrl={googleMapsUrl}
        openingHours={openingHours}
      />
    </InfoWindow>
  );
}

function CafeAdvancedMarker({
  cafeName,
  googleMapsUrl,
  openingHours,
}: CafeMapProps) {
  const map = useMap();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [markerMode, setMarkerMode] = useState<MarkerMode>('pending');

  useEffect(() => {
    if (!map) return;
    let settled = false;

    const evaluateCapabilities = (allowAdvanced: boolean) => {
      const caps = map.getMapCapabilities?.();
      if (!caps) return;
      if (!caps.isAdvancedMarkersAvailable) {
        settled = true;
        setMarkerMode('fallback');
      } else if (allowAdvanced && !settled) {
        settled = true;
        setMarkerMode('advanced');
      }
    };

    evaluateCapabilities(false);

    const capListener = map.addListener('mapcapabilities_changed', () => {
      evaluateCapabilities(true);
    });
    const tilesListener = map.addListener('tilesloaded', () => {
      evaluateCapabilities(true);
    });

    return () => {
      capListener.remove();
      tilesListener.remove();
    };
  }, [map]);

  if (markerMode === 'pending') {
    return null;
  }

  if (markerMode === 'fallback') {
    return infoOpen ? (
      <InfoWindow
        position={JOYS_CAFE_COORDS}
        maxWidth={240}
        onCloseClick={() => setInfoOpen(false)}
      >
        <CafeInfoContent
          cafeName={cafeName}
          googleMapsUrl={googleMapsUrl}
          openingHours={openingHours}
        />
      </InfoWindow>
    ) : null;
  }

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={JOYS_CAFE_COORDS}
        title={cafeName}
        onClick={() => setInfoOpen(true)}
      >
        <Pin background="#711B2B" borderColor="#4B101C" glyphColor="#FFF5E9" scale={1.15} />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => setInfoOpen(false)}
        >
          <CafeInfoContent
            cafeName={cafeName}
            googleMapsUrl={googleMapsUrl}
            openingHours={openingHours}
          />
        </InfoWindow>
      )}
    </>
  );
}

function CafeMapView({ cafeName, googleMapsUrl, openingHours }: CafeMapProps) {
  const status = useApiLoadingStatus();
  const configuredMapId = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <CafeLocationCard
        cafeName={cafeName}
        googleMapsUrl={googleMapsUrl}
        openingHours={openingHours}
      />
    );
  }

  return (
    <div className="w-full h-[360px] rounded-xl overflow-hidden border border-[#711B2B]/15 bg-[#FAF2E8]">
      <GoogleMap
        {...(configuredMapId ? { mapId: configuredMapId } : {})}
        defaultCenter={JOYS_CAFE_COORDS}
        defaultZoom={16}
        gestureHandling="cooperative"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
      >
        {configuredMapId ? (
          <CafeAdvancedMarker
            cafeName={cafeName}
            googleMapsUrl={googleMapsUrl}
            openingHours={openingHours}
          />
        ) : (
          <CustomOverlayPin
            cafeName={cafeName}
            googleMapsUrl={googleMapsUrl}
            openingHours={openingHours}
          />
        )}
      </GoogleMap>
    </div>
  );
}

export function CafeMap(props: CafeMapProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  const existingProvider = useContext(APIProviderContext);
  const [loadError, setLoadError] = useState(false);

  if (!apiKey || loadError) {
    return <CafeLocationCard {...props} />;
  }

  if (existingProvider) {
    return <CafeMapView {...props} />;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['marker']}
      language="en"
      region="IN"
      onError={() => setLoadError(true)}
    >
      <CafeMapView {...props} />
    </APIProvider>
  );
}
