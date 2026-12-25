import { useEffect, useMemo, useState } from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { AlertTriangle, List } from 'lucide-react';
import {
  CATEGORY_META,
  KARACHI_CENTER,
  type Issue,
} from '../types/issue';

interface KarachiMapProps {
  issues: Issue[];
  selectedIssueId?: string | null;
  highlightedIds?: string[];
  onSelectIssue?: (issueId: string) => void;
  pickLocationMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickLocation?: (coords: { lat: number; lng: number }) => void;
  duplicateRadiusMeters?: number;
  center?: [number, number];
  zoom?: number;
  className?: string;
  onRequestListView?: () => void;
  getScoreNumber?: (issue: Issue) => number;
}

function createIssueIcon(
  color: string,
  options: { selected: boolean; highlighted: boolean; resolved: boolean; score?: number },
): L.DivIcon {
  const size = options.selected ? 36 : options.highlighted ? 34 : 26;
  const ringColor = options.highlighted ? '#0d9488' : '#0f172a';
  const opacity = options.resolved ? 0.58 : 1;

  const pulse =
    options.highlighted || options.selected
      ? `<span class="marker-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid ${ringColor};pointer-events:none;"></span>`
      : '';

  const inner =
    options.highlighted && typeof options.score === 'number'
      ? `<span style="color:#fff;font-size:10px;font-weight:800;line-height:1;">${options.score}</span>`
      : `<span style="width:7px;height:7px;border-radius:9999px;background:#fff;opacity:0.95;"></span>`;

  const html = `
    <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;opacity:${opacity};">
      ${pulse}
      <div style="
        width:${size}px;
        height:${size}px;
        border-radius:9999px;
        background:${options.resolved ? '#059669' : color};
        border:${options.selected || options.highlighted ? '3px' : '2.5px'} solid #ffffff;
        box-shadow:${options.selected || options.highlighted ? '0 0 0 2px ' + ringColor + ', 0 8px 18px rgba(15,23,42,0.32)' : '0 4px 10px rgba(15,23,42,0.28)'};
        display:flex;
        align-items:center;
        justify-content:center;
        transition:transform 0.15s ease;
      ">${inner}</div>
    </div>
  `;

  return L.divIcon({
    className: 'shehr-marker-wrapper',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createPickPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'shehr-marker-wrapper',
    html: `
      <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
        <span class="marker-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;border:2px solid #0d9488;"></span>
        <div style="width:20px;height:20px;border-radius:9999px;background:#0d9488;border:3px solid #fff;box-shadow:0 4px 12px rgba(13,148,136,0.45);"></div>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function MapViewportSync({
  center,
  zoom,
  selectedIssue,
}: {
  center?: [number, number];
  zoom?: number;
  selectedIssue?: Issue | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (selectedIssue) {
      map.panTo([selectedIssue.latitude, selectedIssue.longitude], {
        animate: true,
        duration: 0.45,
      });
    }
  }, [map, selectedIssue?.id, selectedIssue?.latitude, selectedIssue?.longitude]);

  useEffect(() => {
    if (center) {
      map.setView(center, zoom ?? map.getZoom(), { animate: true, duration: 0.4 });
    }
  }, [map, center?.[0], center?.[1], zoom]);

  // Ensure Leaflet recalculates dimensions when container resizes
  useEffect(() => {
    const id = window.setTimeout(() => map.invalidateSize(), 150);
    return () => window.clearTimeout(id);
  }, [map]);

  return null;
}

function MapClickHandler({
  enabled,
  onPick,
}: {
  enabled: boolean;
  onPick?: (coords: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(e) {
      if (enabled && onPick) {
        onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

export function KarachiMap({
  issues,
  selectedIssueId,
  highlightedIds = [],
  onSelectIssue,
  pickLocationMode = false,
  pickedCoords,
  onPickLocation,
  duplicateRadiusMeters,
  center,
  zoom = 12,
  className = 'h-full w-full',
  onRequestListView,
  getScoreNumber,
}: KarachiMapProps) {
  const [tileErrors, setTileErrors] = useState(0);
  const highlightSet = useMemo(() => new Set(highlightedIds), [highlightedIds]);
  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  );
  const pickPinIcon = useMemo(() => createPickPinIcon(), []);

  return (
    <div className={`relative overflow-hidden bg-slate-200 ${className}`}>
      <MapContainer
        center={center ?? KARACHI_CENTER}
        zoom={zoom}
        scrollWheelZoom
        className={`h-full w-full ${pickLocationMode ? 'cursor-crosshair' : ''}`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => setTileErrors((c) => c + 1),
          }}
        />

        <MapViewportSync center={center} zoom={zoom} selectedIssue={selectedIssue} />
        <MapClickHandler enabled={pickLocationMode} onPick={onPickLocation} />

        {issues.map((issue) => {
          const meta = CATEGORY_META[issue.category];
          const isSelected = issue.id === selectedIssueId;
          const isHighlighted = highlightSet.has(issue.id);
          const score = getScoreNumber ? getScoreNumber(issue) : undefined;
          const icon = createIssueIcon(meta.markerColor, {
            selected: isSelected,
            highlighted: isHighlighted,
            resolved: issue.status === 'resolved',
            score,
          });

          return (
            <Marker
              key={`${issue.id}-${isSelected}-${isHighlighted}-${issue.status}-${score ?? ''}`}
              position={[issue.latitude, issue.longitude]}
              icon={icon}
              zIndexOffset={isSelected ? 1000 : isHighlighted ? 600 : 0}
              eventHandlers={{
                click: () => onSelectIssue?.(issue.id),
              }}
            >
              <Tooltip direction="top" offset={[0, -14]} opacity={0.96}>
                <div className="max-w-[210px] px-0.5 py-0.5 text-left">
                  <p className="truncate text-[11px] font-semibold text-slate-900">
                    {issue.title}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {meta.shortLabel} · {issue.area}
                  </p>
                </div>
              </Tooltip>
            </Marker>
          );
        })}

        {pickedCoords && duplicateRadiusMeters && (
          <Circle
            center={[pickedCoords.lat, pickedCoords.lng]}
            radius={duplicateRadiusMeters}
            pathOptions={{
              color: '#0d9488',
              fillColor: '#14b8a6',
              fillOpacity: 0.14,
              weight: 2,
              dashArray: '5 5',
            }}
          />
        )}

        {pickedCoords && (
          <Marker
            position={[pickedCoords.lat, pickedCoords.lng]}
            icon={pickPinIcon}
            zIndexOffset={1200}
          >
            <Tooltip direction="top" offset={[0, -12]} permanent>
              <span className="text-[11px] font-semibold text-teal-800">
                Selected report location
              </span>
            </Tooltip>
          </Marker>
        )}
      </MapContainer>

      {tileErrors >= 6 && (
        <div className="pointer-events-auto absolute right-3 top-3 z-[400] max-w-xs rounded-xl border border-amber-200 bg-white/95 p-3 shadow-md">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Map tiles failed to load
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                You may be offline or tiles are blocked. All issues remain accessible in List View.
              </p>
              {onRequestListView && (
                <button
                  type="button"
                  onClick={onRequestListView}
                  className="mt-2 inline-flex items-center gap-1 rounded-md bg-navy-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-navy-800"
                >
                  <List className="h-3 w-3" />
                  Switch to List View
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle category legend overlay */}
      {!pickLocationMode && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] hidden flex-wrap items-center gap-2 rounded-xl border border-slate-200/90 bg-white/92 px-3 py-1.5 text-[11px] shadow-sm backdrop-blur-xs sm:flex">
          {Object.values(CATEGORY_META).map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: cat.markerColor }}
              />
              {cat.shortLabel}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Resolved
          </span>
        </div>
      )}
    </div>
  );
}
