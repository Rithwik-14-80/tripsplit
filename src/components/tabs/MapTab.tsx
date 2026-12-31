import { useEffect, useMemo, useState, type FormEvent } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Compass,
  Crosshair,
  ExternalLink,
  Flag,
  MapPin,
  Navigation,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { CHECKIN_STATUS_PRESETS } from '../../config/app';
import type { CheckIn, MeetingPin, Member, Trip } from '../../types';
import { formatRelativeTime, getInitials } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import { useToast } from '../ui/ToastProvider';
import { RubberStampBadge, TactileButton } from '../ui3d';

const SAFE_HEX_COLOR_REGEX = /^#[0-9a-fA-F]{3,8}$/;

function sanitizeHexColor(color: string): string {
  return SAFE_HEX_COLOR_REGEX.test(color) ? color : '#1B4332';
}

function createMemberDivIcon(name: string, color: string, isStale: boolean): L.DivIcon {
  const safeInitials = getInitials(name).replace(/[^A-Z0-9?]/g, '').slice(0, 2) || '?';
  const safeColor = sanitizeHexColor(color);
  const opacity = isStale ? '0.8' : '1';
  return L.divIcon({
    className: 'tripsplit-marker',
    html: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;opacity:${opacity};">
      <div style="width:36px;height:36px;border-radius:9999px;background:${safeColor};color:#FFFDF8;font-family:'IBM Plex Mono',monospace;font-weight:600;font-size:11px;display:flex;align-items:center;justify-content:center;border:2.5px solid #1B1917;box-shadow:0 3px 0 rgba(27,25,23,0.45);">${safeInitials}</div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #1B1917;margin-top:-1px;"></div>
    </div>`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    popupAnchor: [0, -40],
  });
}

function createMeetingDivIcon(): L.DivIcon {
  return L.divIcon({
    className: 'tripsplit-meeting-marker',
    html: `<div style="display:flex;flex-direction:column;align-items:center;">
      <div style="width:40px;height:40px;border-radius:12px;background:#C84B31;color:#FFFDF8;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center;border:2.5px solid #1B1917;box-shadow:0 3px 0 rgba(27,25,23,0.5);">★</div>
      <div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:9px solid #1B1917;margin-top:-1px;"></div>
    </div>`,
    iconSize: [40, 48],
    iconAnchor: [20, 46],
    popupAnchor: [0, -44],
  });
}

function MapAutoFit({ points }: { points: Array<[number, number]> }) {
  const map = useMap();
  const [fitted, setFitted] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (fitted || points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: false });
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [44, 44], maxZoom: 15 });
    }
    setFitted(true);
  }, [fitted, map, points]);

  return null;
}

function MapClickPicker({
  active,
  onPick,
}: {
  active: boolean;
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (active) {
        onPick(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

export function MapTab({
  trip,
  members,
  currentMember,
  currentUserUid,
  checkins,
  isOnline,
  onSaveCheckIn,
  onSaveMeetingPin,
}: {
  trip: Trip;
  members: Member[];
  currentMember: Member | null;
  currentUserUid: string;
  checkins: CheckIn[];
  isOnline: boolean;
  onSaveCheckIn: (checkIn: CheckIn) => Promise<void>;
  onSaveMeetingPin: (pin: MeetingPin | null) => Promise<void>;
}) {
  const { showToast } = useToast();
  const [statusChoice, setStatusChoice] = useState<string>(CHECKIN_STATUS_PRESETS[0]);
  const [note, setNote] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [justCheckedInId, setJustCheckedInId] = useState<string | null>(null);
  const [geoError, setGeoError] = useState('');
  const [tileErrors, setTileErrors] = useState(0);

  // Meeting pin modal state
  const [pinMode, setPinMode] = useState(false);
  const [pendingPinCoords, setPendingPinCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [pinLabel, setPinLabel] = useState('');
  const [pinTime, setPinTime] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const memberNameByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      if (m.authUid) map.set(m.authUid, m.displayName);
    }
    return map;
  }, [members]);

  const mapPoints = useMemo(() => {
    const pts: Array<[number, number]> = checkins.map((c) => [c.lat, c.lng]);
    if (trip.meetingPin) pts.push([trip.meetingPin.lat, trip.meetingPin.lng]);
    return pts;
  }, [checkins, trip.meetingPin]);

  const defaultCenter: [number, number] = mapPoints[0] ?? [15.5553, 73.7517];

  const handleCheckInHere = () => {
    if (!currentMember) {
      showToast('Select your traveler tag in the Trip tab first.', { variant: 'error' });
      return;
    }
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser. Check-in notes stay visible below.');
      return;
    }

    setGeoError('');
    setCheckingIn(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await onSaveCheckIn({
            memberId: currentMember.id,
            memberName: currentMember.displayName,
            avatarColor: currentMember.avatarColor,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            status: statusChoice,
            note: note.trim(),
            updatedAt: Date.now(),
          });
          setNote('');
          setJustCheckedInId(currentMember.id);
          showToast(`Checked in as "${statusChoice}"`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Could not save check-in.', {
            variant: 'error',
          });
        } finally {
          setCheckingIn(false);
        }
      },
      (err) => {
        setCheckingIn(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission denied. Enable location access in browser settings to check in with GPS.',
          );
        } else {
          setGeoError('Could not fetch your current location. Check GPS signal and try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  };

  const handleUseGpsForMeetingPin = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation unavailable. Tap anywhere on the map to place the pin.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPendingPinCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPinLabel(trip.meetingPin?.label || '');
        setPinTime(trip.meetingPin?.timeLabel || '');
        setPinMode(false);
      },
      () => {
        setGeoError('Location unavailable. Tap anywhere on the map to drop the Meeting Pin.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSaveMeetingPin = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingPinCoords || !pinLabel.trim()) return;
    setSavingPin(true);
    try {
      await onSaveMeetingPin({
        lat: pendingPinCoords.lat,
        lng: pendingPinCoords.lng,
        label: pinLabel.trim(),
        timeLabel: pinTime.trim(),
        updatedBy: currentUserUid,
        updatedAt: Date.now(),
      });
      setPendingPinCoords(null);
      showToast('Meeting Point pin updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update Meeting Point.', {
        variant: 'error',
      });
    } finally {
      setSavingPin(false);
    }
  };

  const googleMapsUrl = (lat: number, lng: number) =>
    `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;

  return (
    <div className="space-y-4">
      {/* Opt-In Check-In Action Bar (outside map container) */}
      <div className="ticket-card rounded-3xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
              Field Check-In
            </h3>
            <p className="text-[11px] text-[#635B51] dark:text-[#A69E92]">
              Manual pin only — zero background GPS tracking.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#1B4332]/30 bg-[#DCE8E1] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] text-[#1B4332] uppercase dark:bg-[#1E3329] dark:text-[#7BC4A3]">
            <MapPin className="h-3 w-3 shrink-0" />
            Opt-In
          </span>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {CHECKIN_STATUS_PRESETS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusChoice(status)}
              className={`shrink-0 cursor-pointer rounded-full border-[1.5px] px-3 py-1 font-mono text-[11px] font-semibold transition ${
                statusChoice === status
                  ? 'border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917] dark:border-[#4EA882] dark:bg-[#2D6A4F]'
                  : 'border-[var(--hairline)] bg-[#EAE2D3]/55 text-[#1B1917] hover:bg-[#EAE2D3] dark:bg-[#262F2B] dark:text-[#F3EDE2]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={120}
            placeholder="Short note (e.g., Waiting by ferry gate)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="flex-1 rounded-xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
          />
          <TactileButton
            variant="terracotta"
            size="sm"
            disabled={checkingIn}
            onClick={handleCheckInHere}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {checkingIn ? 'Locating...' : 'Check In Here'}
          </TactileButton>
        </div>

        {geoError && (
          <p className="mt-2.5 rounded-xl border border-[#A86D14]/40 bg-[#F7EACD] px-3 py-2 text-xs text-[#5E3C08] dark:bg-[#382B14] dark:text-[#E5B863]">
            {geoError}
          </p>
        )}
      </div>

      {/* Map Pin Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <TactileButton
            variant={pinMode ? 'crimson' : 'paper'}
            size="sm"
            onClick={() => setPinMode((v) => !v)}
          >
            <Flag className="h-3.5 w-3.5" />
            {pinMode ? 'Tap Map to Drop' : 'Set Meeting Pin'}
          </TactileButton>
          <TactileButton variant="paper" size="sm" onClick={handleUseGpsForMeetingPin}>
            <Navigation className="h-3.5 w-3.5" />
            Pin Here
          </TactileButton>
        </div>
        {trip.meetingPin && (
          <button
            type="button"
            onClick={() => void onSaveMeetingPin(null)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] font-semibold text-[#A63232] uppercase hover:bg-[#F5DEDE] dark:text-[#DF6B6B]"
          >
            <Trash2 className="h-3 w-3" />
            Clear Pin
          </button>
        )}
      </div>

      {(!isOnline || tileErrors >= 3) && (
        <div className="flex items-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[#A86D14]/60 bg-[#F7EACD] px-3.5 py-2.5 text-xs text-[#5E3C08] dark:bg-[#382B14] dark:text-[#E5B863]">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            Map tiles may be unavailable offline. Latest check-in stubs stay readable below.
          </span>
        </div>
      )}

      {/* CRITICAL LEAFLET SAFETY: Zero CSS perspective/rotate/scale3d/filter wrapping MapContainer */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#1B1917] bg-[#EAE2D3] shadow-ticket dark:border-[#F3EDE2]/35">
        {/* Vintage Compass Bezel Header */}
        <div className="flex items-center justify-between border-b-[1.5px] border-[#1B1917] bg-[#1B4332] px-4 py-2 text-[#FFFDF8]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] uppercase">
            <Compass className="h-3.5 w-3.5 text-[#E5A93D]" />
            Field Atlas · {trip.code}
          </span>
          <div className="flex items-center gap-2">
            <span className="brass-rivet" aria-hidden="true" />
            <span className="brass-rivet" aria-hidden="true" />
          </div>
        </div>

        {/* Un-transformed Leaflet viewport */}
        <div className="h-[340px] w-full sm:h-[400px]">
          <MapContainer
            center={defaultCenter}
            zoom={13}
            scrollWheelZoom={true}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              eventHandlers={{
                tileerror: () => setTileErrors((c) => c + 1),
              }}
            />
            <MapAutoFit points={mapPoints} />
            <MapClickPicker
              active={pinMode}
              onPick={(lat, lng) => {
                setPendingPinCoords({ lat, lng });
                setPinLabel(trip.meetingPin?.label || '');
                setPinTime(trip.meetingPin?.timeLabel || '');
                setPinMode(false);
              }}
            />

            {trip.meetingPin && (
              <Marker
                position={[trip.meetingPin.lat, trip.meetingPin.lng]}
                icon={createMeetingDivIcon()}
              >
                <Popup>
                  <div className="min-w-[165px] text-xs">
                    <p className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[#C84B31] uppercase">
                      Meeting Point
                    </p>
                    <p className="mt-0.5 font-display text-sm font-bold text-[#1B1917]">
                      {trip.meetingPin.label}
                    </p>
                    {trip.meetingPin.timeLabel && (
                      <p className="font-mono text-[11px] text-[#635B51]">
                        Meet at {trip.meetingPin.timeLabel}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[10px] text-[#635B51]">
                      {formatRelativeTime(trip.meetingPin.updatedAt)} ·{' '}
                      {memberNameByUid.get(trip.meetingPin.updatedBy) || 'member'}
                    </p>
                    <a
                      href={googleMapsUrl(trip.meetingPin.lat, trip.meetingPin.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#1B4332] underline"
                    >
                      Open in Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </Popup>
              </Marker>
            )}

            {checkins.map((c) => {
              const isStale = Date.now() - c.updatedAt > 2 * 3_600_000;
              return (
                <Marker
                  key={c.memberId}
                  position={[c.lat, c.lng]}
                  icon={createMemberDivIcon(c.memberName, c.avatarColor, isStale)}
                >
                  <Popup>
                    <div className="min-w-[165px] text-xs">
                      <p className="font-display text-sm font-bold text-[#1B1917]">
                        {c.memberName}
                      </p>
                      <p className="font-mono text-[10px] font-semibold text-[#1B4332] uppercase">
                        {c.status}
                      </p>
                      {c.note && <p className="mt-1 text-[#635B51]">{c.note}</p>}
                      <p className="mt-1 font-mono text-[10px] text-[#635B51]">
                        {formatRelativeTime(c.updatedAt)}
                      </p>
                      <a
                        href={googleMapsUrl(c.lat, c.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-semibold text-[#1B4332] underline"
                      >
                        Directions <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>

        {/* Bottom brass rivet strip */}
        <div className="flex items-center justify-between border-t border-[var(--hairline)] bg-[#FFFDF8] px-4 py-1.5 font-mono text-[10px] text-[#635B51] dark:bg-[#1D2421] dark:text-[#A69E92]">
          <span className="brass-rivet" aria-hidden="true" />
          <span>{checkins.length} pins logged · OpenStreetMap</span>
          <span className="brass-rivet" aria-hidden="true" />
        </div>
      </div>

      {/* Meeting Point Banner */}
      {trip.meetingPin && (
        <div className="ticket-card flex items-center justify-between gap-3 rounded-2xl border-[#1B1917] bg-[#F8E4DD] px-4 py-3 text-[#1B1917] dark:bg-[#3A221C] dark:text-[#F3EDE2]">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#1B1917] bg-[#C84B31] text-[#FFFDF8]">
              <Flag className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold">
                {trip.meetingPin.label}
                {trip.meetingPin.timeLabel ? ` — ${trip.meetingPin.timeLabel}` : ''}
              </p>
              <p className="font-mono text-[10px] text-[#635B51] uppercase dark:text-[#E89B86]">
                Meeting Point · {formatRelativeTime(trip.meetingPin.updatedAt)}
              </p>
            </div>
          </div>
          <a
            href={googleMapsUrl(trip.meetingPin.lat, trip.meetingPin.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-tactile inline-flex shrink-0 items-center gap-1 rounded-xl border-[1.5px] border-[#1B1917] border-b-[3px] bg-[#C84B31] px-3 py-1.5 text-xs font-semibold text-[#FFFDF8]"
          >
            Go <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Member Check-In Stubs (below map) */}
      <section className="space-y-2">
        <h3 className="px-1 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#635B51] uppercase dark:text-[#A69E92]">
          Check-In Log ({checkins.length})
        </h3>
        {checkins.length === 0 ? (
          <div className="ledger-grid rounded-2xl border-[1.5px] border-dashed border-[var(--hairline)] bg-[#FFFDF8]/70 p-6 text-center text-xs text-[#635B51] dark:bg-[#1D2421]/60 dark:text-[#A69E92]">
            No check-in stubs yet. Tap <strong>Check In Here</strong> above to drop your pin.
          </div>
        ) : (
          <div className="ticket-card divide-y divide-dashed divide-[var(--hairline)] overflow-hidden rounded-2xl">
            {checkins.map((c) => {
              const stamped = justCheckedInId === c.memberId;
              return (
                <div
                  key={c.memberId}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Avatar name={c.memberName} color={c.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-[#1B1917] dark:text-[#F3EDE2]">
                          {c.memberName}
                        </span>
                        <span className="rounded border border-[#1B4332]/30 bg-[#DCE8E1] px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.06em] text-[#1B4332] uppercase dark:bg-[#1E3329] dark:text-[#7BC4A3]">
                          {c.status}
                        </span>
                        {stamped && (
                          <RubberStampBadge label="Checked In" tone="pine" size="sm" animate />
                        )}
                      </div>
                      {c.note && (
                        <p className="mt-0.5 text-xs text-[#1B1917]/80 dark:text-[#F3EDE2]/80">
                          {c.note}
                        </p>
                      )}
                      <p className="font-mono mt-0.5 text-[10px] text-[#635B51] dark:text-[#A69E92]">
                        {formatRelativeTime(c.updatedAt)} · {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                      </p>
                    </div>
                  </div>
                  <a
                    href={googleMapsUrl(c.lat, c.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${c.memberName} location in Google Maps`}
                    className="btn-tactile inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#1B1917]/30 border-b-2 bg-[#F4EFE4] px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#1B1917] uppercase dark:bg-[#262F2B] dark:text-[#F3EDE2]"
                  >
                    Maps
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Meeting Point Modal */}
      {pendingPinCoords && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center bg-[#1B1917]/60 p-4"
          onClick={() => setPendingPinCoords(null)}
        >
          <form
            onSubmit={handleSaveMeetingPin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl border-[1.5px] border-[#1B1917] bg-[#FFFDF8] p-5 text-[#1B1917] shadow-dock dark:border-[#F3EDE2]/30 dark:bg-[#1D2421] dark:text-[#F3EDE2]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Set Meeting Point</h3>
              <button
                type="button"
                onClick={() => setPendingPinCoords(null)}
                className="cursor-pointer rounded-lg p-1 text-[#635B51] hover:bg-[#EAE2D3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="font-mono text-[11px] text-[#635B51] dark:text-[#A69E92]">
              {pendingPinCoords.lat.toFixed(5)}, {pendingPinCoords.lng.toFixed(5)}
            </p>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Label (e.g., Main Gate, Ferry Dock)"
              value={pinLabel}
              onChange={(e) => setPinLabel(e.target.value)}
              className="w-full rounded-xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-3.5 py-2.5 text-sm outline-none focus:border-[#C84B31] dark:bg-[#141916]"
            />
            <input
              type="text"
              maxLength={40}
              placeholder="Time (optional, e.g., 6:30 PM)"
              value={pinTime}
              onChange={(e) => setPinTime(e.target.value)}
              className="font-money w-full rounded-xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-3.5 py-2.5 text-sm outline-none focus:border-[#C84B31] dark:bg-[#141916]"
            />
            <TactileButton type="submit" variant="terracotta" size="lg" fullWidth disabled={savingPin}>
              {savingPin ? 'Saving Pin...' : 'Save Meeting Point'}
            </TactileButton>
          </form>
        </div>
      )}
    </div>
  );
}
