import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActionBar } from "../../crud/shared/action-bar";
import { useTranslation } from "@simplix-react/i18n/react";

import type { CommonFieldProps } from "../../crud/shared/types";
import { MapPinIcon, MagnifyingGlassIcon, LocateIcon, SunIcon, MoonIcon, XIcon } from "../../crud/shared/icons";
import { useFlatUIComponents } from "../../provider/ui-provider";
import { partAttributes, slotAttributes } from "../../design/slot-style";
import {
  locationActionsStyle,
  locationCardStyle,
  locationClearStyle,
  locationCoordsStyle,
  locationHeaderStyle,
  locationLocateIconStyle,
  locationLocateStyle,
  locationMapStyle,
  locationOpenStyle,
  locationPreviewButtonStyle,
  locationPreviewStyle,
  locationPromptStyle,
  locationReadoutStyle,
  locationResultStyle,
  locationResultTextStyle,
  locationResultsStyle,
  locationRowStyle,
  locationSearchIconStyle,
  locationSearchInputStyle,
  locationThemeButtonStyle,
  locationThemeToggleStyle,
  locationUnavailableStyle,
} from "./location-picker-field.style";

import { Map, MapMarker } from "../../base/map/map";
import { FieldWrapper } from "../shared/field-wrapper";
import { useFocusLeft } from "../../hooks/use-focus-left";


/** Props for the {@link LocationPickerField} component. */
export interface LocationPickerFieldProps extends CommonFieldProps {
  latitude: number;
  longitude: number;
  onLocationChange: (lat: number, lng: number) => void;
  zoom?: number;
  mapHeight?: string;
  /** Custom marker icon. Replaces the default blue dot. */
  markerIcon?: ReactNode;
  /** PMTiles file URL for offline map fallback (e.g. "/offline-map.pmtiles"). */
  fallbackTileUrl?: string;
}

// Default center: Seoul
const DEFAULT_LAT = 37.5665;
const DEFAULT_LNG = 126.978;

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function safeCenter(lat: number, lng: number): { lat: number; lng: number } {
  if (lat === 0 && lng === 0) return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
  if (!isValidLatLng(lat, lng)) return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
  return { lat, lng };
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

/**
 * Map-based location picker field with dialog.
 * Shows coordinates inline with a button to open a map dialog.
 * Falls back to manual number inputs when offline.
 */
export function LocationPickerField({
  latitude,
  longitude,
  onLocationChange,
  zoom = 13,
  mapHeight = "400px",
  markerIcon,
  fallbackTileUrl,
  label,
  labelKey,
  error,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: LocationPickerFieldProps) {
  const { Input } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const canUseMap = (online || !!fallbackTileUrl) && !mapError;
  const hasLocation = isValidLatLng(latitude, longitude) && !(latitude === 0 && longitude === 0);

  const formatCoord = (v: number) =>
    v === 0 ? "0" : v.toFixed(6);

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      error={error}
      description={description}
      required={required}
      disabled={disabled}
      className={className}
      {...variantProps}
    >
      {canUseMap ? (
        <>
        {hasLocation ? (
          <div className="overflow-hidden" {...slotAttributes(locationCardStyle, {})}>
            <span
              className="flex items-center justify-between"
              {...slotAttributes(locationHeaderStyle, {})}
            >
              <span {...slotAttributes(locationCoordsStyle, {})}>
                {formatCoord(latitude)}, {formatCoord(longitude)}
              </span>
              <span className="flex items-center" {...slotAttributes(locationActionsStyle, {})}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onLocationChange(0, 0)}
                  className="inline-flex h-7 w-7 items-center justify-center disabled:pointer-events-none"
                  {...slotAttributes(locationClearStyle, {})}
                  aria-label={label ? t("filter.clearField", { label }) : t("field.clearLocation")}
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setOpen(true)}
                  className="inline-flex h-7 items-center disabled:pointer-events-none"
                  {...slotAttributes(locationOpenStyle, {})}
                  aria-label={t("field.selectLocationOnMap")}
                >
                  <MapPinIcon className="h-3.5 w-3.5" />
                </button>
              </span>
            </span>

            <button
              type="button"
              disabled={disabled}
              onClick={() => setOpen(true)}
              className="block w-full disabled:pointer-events-none"
              {...slotAttributes(locationPreviewButtonStyle, {})}
              aria-label={t("field.openMap")}
            >
              <div
                className="pointer-events-none h-[150px]"
                {...slotAttributes(locationPreviewStyle, {})}
              >
                <Map
                  center={[longitude, latitude]}
                  zoom={zoom}
                  interactive={false}
                  fallbackTileUrl={fallbackTileUrl}
                >
                  <MapMarker longitude={longitude} latitude={latitude}>{markerIcon}</MapMarker>
                </Map>
              </div>
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen(true)}
            className="flex h-8 w-full items-center justify-between disabled:pointer-events-none"
            {...slotAttributes(locationPromptStyle, {})}
          >
            <span>{t("field.selectLocationPrompt")}</span>
            <MapPinIcon className="h-4 w-4" />
          </button>
        )}

        <LocationPickerDialog
          open={open}
          onOpenChange={setOpen}
          latitude={latitude}
          longitude={longitude}
          zoom={zoom}
          mapHeight={mapHeight}
          onConfirm={(lat, lng) => {
            onLocationChange(lat, lng);
            setOpen(false);
          }}
          onMapError={() => setMapError(true)}
          markerIcon={markerIcon}
          fallbackTileUrl={fallbackTileUrl}
        />
        </>
      ) : (
        <span className="flex items-center" {...slotAttributes(locationRowStyle, {})}>
          <Input
            type="number"
            value={latitude === 0 ? "" : String(latitude)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              const v = e.target.value === "" ? 0 : Number(e.target.value);
              if (!Number.isNaN(v)) onLocationChange(v, longitude);
            }}
            placeholder={t("field.latitude")}
            step="any"
            disabled={disabled}
            className="w-32"
          />
          <Input
            type="number"
            value={longitude === 0 ? "" : String(longitude)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              const v = e.target.value === "" ? 0 : Number(e.target.value);
              if (!Number.isNaN(v)) onLocationChange(latitude, v);
            }}
            placeholder={t("field.longitude")}
            step="any"
            disabled={disabled}
            className="w-32"
          />
          <button
            type="button"
            disabled
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center"
            {...slotAttributes(locationUnavailableStyle, {})}
            title={t("field.mapUnavailable")}
            aria-label={t("field.mapUnavailable")}
          >
            <MapPinIcon className="h-4 w-4" />
          </button>
        </span>
      )}
    </FieldWrapper>
  );
}

// ── Dialog ──

interface LocationPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  latitude: number;
  longitude: number;
  zoom: number;
  mapHeight: string;
  onConfirm: (lat: number, lng: number) => void;
  onMapError: () => void;
  markerIcon?: ReactNode;
  fallbackTileUrl?: string;
}

function LocationPickerDialog({
  open,
  onOpenChange,
  latitude,
  longitude,
  zoom,
  mapHeight,
  onConfirm,
  onMapError,
  markerIcon,
  fallbackTileUrl,
}: LocationPickerDialogProps) {
  const { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const center = safeCenter(latitude, longitude);

  const [tempLat, setTempLat] = useState(center.lat);
  const [tempLng, setTempLng] = useState(center.lng);
  const [mapTheme, setMapTheme] = useState<"light" | "dark">(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
  );
  const mapRef = useRef<maplibregl.Map | null>(null);

  // Reset temp when dialog opens
  useEffect(() => {
    if (open) {
      const c = safeCenter(latitude, longitude);
      setTempLat(c.lat);
      setTempLng(c.lng);
      setMapTheme(
        document.documentElement.classList.contains("dark") ? "dark" : "light",
      );
    }
  }, [open, latitude, longitude]);

  const handleMapClick = useCallback((e: maplibregl.MapMouseEvent) => {
    setTempLat(e.lngLat.lat);
    setTempLng(e.lngLat.lng);
  }, []);

  // Attach click handler to map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !open) return;

    map.on("click", handleMapClick);
    return () => { map.off("click", handleMapClick); };
  }, [open, handleMapClick]);

  const [locating, setLocating] = useState(false);

  const handleSearchSelect = useCallback(
    (lat: number, lng: number) => {
      setTempLat(lat);
      setTempLng(lng);
      mapRef.current?.flyTo({ center: [lng, lat], zoom: 15 });
    },
    [],
  );

  const handleLocate = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setTempLat(lat);
        setTempLng(lng);
        mapRef.current?.flyTo({ center: [lng, lat], zoom: 15 });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Centred and as tall as its content on a phone, as the read-only map is. */}
      <DialogContent className="sm:max-w-2xl" fillPhone={false}>
        <DialogHeader>
          <DialogTitle>{t("field.selectLocation")}</DialogTitle>
          <DialogDescription className="sr-only">
            {t("field.clickOrDragToSelect")}
          </DialogDescription>
        </DialogHeader>

        <span className="flex items-center" {...slotAttributes(locationRowStyle, {})}>
          <span className="flex-1">
            <GeoSearch onSelect={handleSearchSelect} />
          </span>
          <button
            type="button"
            disabled={locating}
            onClick={handleLocate}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center disabled:pointer-events-none"
            {...slotAttributes(locationLocateStyle, {})}
            title={t("field.detectLocation")}
            aria-label={t("field.detectLocation")}
          >
            <LocateIcon className="h-4 w-4" {...slotAttributes(locationLocateIconStyle, { locating })} />
          </button>
        </span>

        <div
          className="relative overflow-hidden"
          style={{ height: mapHeight }}
          {...slotAttributes(locationCardStyle, {})}
        >
          <Map
            ref={(m) => {
              mapRef.current = m;
              if (m) m.on("click", handleMapClick);
            }}
            partProps={partAttributes(locationMapStyle, { theme: mapTheme === "dark" ? "dark" : "light" })}
            center={[center.lng, center.lat]}
            zoom={zoom}
            theme={mapTheme}
            projection={{ type: "globe" }}
            onError={onMapError}
            fallbackTileUrl={fallbackTileUrl}
          >
            <MapMarker
              longitude={tempLng}
              latitude={tempLat}
              draggable
              onDragEnd={({ lng, lat }) => {
                setTempLat(lat);
                setTempLng(lng);
              }}
            >
              {markerIcon}
            </MapMarker>
          </Map>

          {/* Theme toggle — bottom left */}
          <span
            className="absolute bottom-2 left-2 z-10 inline-flex overflow-hidden"
            {...slotAttributes(locationThemeToggleStyle, {})}
          >
            <button
              type="button"
              onClick={() => setMapTheme("light")}
              className="inline-flex h-7 w-7 items-center justify-center"
              {...slotAttributes(locationThemeButtonStyle, {
                state: mapTheme === "light" ? "light-active" : "light-idle",
              })}
              aria-label={t("field.mapLight")}
            >
              <SunIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMapTheme("dark")}
              className="inline-flex h-7 w-7 items-center justify-center"
              {...slotAttributes(locationThemeButtonStyle, {
                state: mapTheme === "dark" ? "dark-active" : "dark-idle",
              })}
              aria-label={t("field.mapDark")}
            >
              <MoonIcon className="h-3.5 w-3.5" />
            </button>
          </span>

          {/* Coordinates — bottom right, clear of the map's attribution button in the corner */}
          <span
            className="absolute bottom-2 right-10 z-10"
            {...slotAttributes(locationReadoutStyle, {})}
          >
            {tempLat.toFixed(6)}, {tempLng.toFixed(6)}
          </span>
        </div>

        <DialogFooter>
          {/* The picked point is saved into the field: the standard group's commit, then the way out. */}
          <ActionBar
            confirm={{ label: t("field.confirmLocation"), onClick: () => onConfirm(tempLat, tempLng) }}
            exit={{ label: t("field.cancelLocation"), onClick: () => onOpenChange(false) }}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Geocoding search ──

function GeoSearch({ onSelect }: { onSelect: (lat: number, lng: number) => void }) {
  const { Button, Input } = useFlatUIComponents();
  const { t } = useTranslation("simplix/ui");
  const [query, setQuery] = useState("");
  // Null until a search has answered, so "no results" is said only about a search that was made.
  const [results, setResults] = useState<NominatimResult[] | null>(null);
  const [showResults, setShowResults] = useState(false);
  // The results close when focus leaves the search as a whole: the button and the list are part of
  // it, so pressing either keeps them open.
  const searchRef = useRef<HTMLDivElement>(null);
  useFocusLeft(searchRef, showResults, () => setShowResults(false));
  const [searching, setSearching] = useState(false);

  // One request per search the user asks for: the public Nominatim server forbids searching while
  // the user types (https://operations.osmfoundation.org/policies/nominatim/).
  const search = async () => {
    const term = query.trim();
    if (!term || searching) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(term)}&format=json&limit=5`,
      );
      if (res.ok) {
        setResults((await res.json()) as NominatimResult[]);
        setShowResults(true);
      }
    } catch {
      // Silently fail on network error
    } finally {
      setSearching(false);
    }
  };

  return (
    <div
      ref={searchRef}
      className="relative"
      onBlur={(e: React.FocusEvent<HTMLDivElement>) => {
        if (e.relatedTarget === null) setShowResults(false);
      }}
    >
      <span className="relative flex items-center">
        <MagnifyingGlassIcon
          // Above the input: a focused control is lifted to z-index 1 (theme/base.css) so its halo
          // clears its neighbours, and as a flex item it would then cover the magnifier.
          className="pointer-events-none absolute left-2 z-[2] h-4 w-4"
          {...slotAttributes(locationSearchIconStyle, {})}
        />
        <Input
          type="text"
          value={query}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setQuery(e.target.value);
            setResults(null);
          }}
          onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            // The picker opens inside a record form: Enter searches and never submits that form.
            e.preventDefault();
            void search();
          }}
          placeholder={t("field.searchLocation")}
          {...partAttributes(locationSearchInputStyle, {})}
          onFocus={() => results !== null && setShowResults(true)}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          // As tall as the search input and the locate button on the same row.
          className="ml-2 h-8 shrink-0"
          disabled={searching || !query.trim()}
          onClick={() => void search()}
        >
          {t("common.search")}
        </Button>
      </span>

      {showResults && results !== null && (
        <ul
          className="absolute z-50 max-h-48 w-full overflow-auto"
          {...slotAttributes(locationResultsStyle, {})}
        >
          {results.length === 0 && (
            <li>
              <span className="block" {...slotAttributes(locationResultTextStyle, {})}>{t("field.noResults")}</span>
            </li>
          )}
          {results.map((r) => (
            <li key={r.place_id}>
              <button
                type="button"
                className="w-full"
                {...slotAttributes(locationResultStyle, {})}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(Number(r.lat), Number(r.lon));
                  setQuery(r.display_name.split(",").slice(0, 2).join(","));
                  setShowResults(false);
                }}
              >
                <span className="line-clamp-2" {...slotAttributes(locationResultTextStyle, {})}>{r.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
