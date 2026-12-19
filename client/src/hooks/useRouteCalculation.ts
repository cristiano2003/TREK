import { useRoadtripSettings } from './useRoadtripSettings'
import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useTripStore } from '../store/tripStore'
import { useSettingsStore } from '../store/settingsStore'
import { useTripAddonEnabled } from '../store/tripAddonsStore'
import type { RouteProfileKey } from '../components/Map/routeRetry'
import { TRANSPORT_TYPES, type DayRouteInputs } from '../components/Map/dayRoutePlan'
import { dayRouteRuns, routeDayRuns } from '../components/Map/dayRouteLegs'
import { viaKeyOf } from '../utils/dayRouteVias'
import type { RoadtripVia } from '@trek/shared'
import type { TripStoreState } from '../store/tripStore'
import type { RouteSegment, RouteResult, RouteVia, Accommodation } from '../types'

const NO_ACCOMMODATIONS: Accommodation[] = []
const NO_VIAS: Record<number, RoadtripVia[]> = {}

/**
 * Manages route calculation state for a selected day. Extracts geo-coded waypoints from
 * day assignments, draws a straight-line route immediately, then upgrades it to real OSRM
 * road geometry with per-segment durations. Aborts in-flight requests when the day changes.
 *
 * `roadtripVias` are the road trip's vias by day: a road picked there is the road this
 * day drives too (#2580). Absent, or empty while the road trip addon is off.
 */
export function useRouteCalculation(tripStore: Pick<TripStoreState, 'assignments'> & {
  roadtripVias?: Record<number, RoadtripVia[]>
  tourStageStops?: DayRouteInputs['tourStageStops']
  includeLocatedBookings?: boolean
}, selectedDayId: number | null, enabled: boolean = true, profile: RouteProfileKey = 'driving', accommodations: Accommodation[] = NO_ACCOMMODATIONS) {
  const viasByDay = tripStore.roadtripVias ?? NO_VIAS
  // MDT-02: a day holding one stage of a multi-day tour routes to that stage.
  const tourStageStops = tripStore.tourStageStops
  const includeLocatedBookings = tripStore.includeLocatedBookings
  const [route, setRoute] = useState<[number, number][][] | null>(null)
  const [routeInfo, setRouteInfo] = useState<RouteResult | null>(null)
  const [routeSegments, setRouteSegments] = useState<RouteSegment[]>([])
  // One flag per polyline of `route`: true where the stretch is walked, which the map
  // draws dashed so it reads apart from the drive (#2532).
  const [routeWalking, setRouteWalking] = useState<boolean[]>([])
  // Charging stops / rest areas a plugin route places on the drawn line.
  const [routeVias, setRouteVias] = useState<RouteVia[]>([])
  const mirrorServiceStops = useRoadtripSettings(s => s.roadtrip_service_stops_in_days !== false)
  const activeTripId = useTripStore(s => s.trip?.id)
  const toursEnabled = useTripAddonEnabled(activeTripId, 'tours')
  const places = useTripStore(s => s.places)
  const routeAbortRef = useRef<AbortController | null>(null)
  const reservationsForSignature = useTripStore((s) => s.reservations)
  // Recompute when the selected day's whole-day default mode changes (#1281) —
  // including a remote collaborator's change, which arrives as day:updated and only
  // touches state.days (otherwise not an effect dependency, so the map/mobile
  // connectors would stay in the old mode while the sidebar already switched).
  const selectedDayDefaultMode = useTripStore((s) => (selectedDayId ? s.days?.find(d => d.id === selectedDayId)?.default_transport_mode ?? null : null))
  // Draw the day's accommodation bookend legs (hotel → first stop, last stop →
  // hotel) unless the user turned the setting off — same gate as the sidebar.
  const optimizeFromAccommodation = useSettingsStore((s) => s.settings.optimize_from_accommodation)
  // Recompute when the user flips km↔mi so leg distances (formatted at compute time)
  // refresh instead of showing stale cached text (#1300).
  const distanceUnit = useSettingsStore((s) => s.settings.distance_unit)
  const viaKey = useMemo(() => viaKeyOf(viasByDay), [viasByDay])

  const updateRouteForDay = useCallback(async (dayId: number | null) => {
    if (routeAbortRef.current) routeAbortRef.current.abort()
    // Route is manual: only compute when explicitly enabled (the "show route" toggle).
    if (!dayId || !enabled) { setRoute(null); setRouteWalking([]); setRouteSegments([]); setRouteVias([]); return }
    // Read directly from store (not a render-phase ref) so callers after optimistic
    // updates or non-optimistic deletes always see the latest assignments.
    const state = useTripStore.getState()
    const allDays = state.days || []
    const runsWithHotel = dayRouteRuns(dayId, {
      days: allDays,
      assignments: state.assignments || {},
      reservations: state.reservations || [],
      accommodations,
      optimizeFromAccommodation,
      toursEnabled,
      places,
      tourStageStops,
      includeLocatedBookings,
      mirrorServiceStops,
    })
    const day = allDays.find(d => d.id === dayId)

    if (runsWithHotel.length === 0) { setRoute(null); setRouteWalking([]); setRouteSegments([]); setRouteVias([]); return }

    // Draw straight lines immediately for snappiness, then upgrade to the real
    // OSRM (or plugin-provided) road geometry.
    setRoute(runsWithHotel.map(r => r.map(p => [p.lat, p.lng] as [number, number])))
    setRouteWalking([])

    const controller = new AbortController()
    routeAbortRef.current = controller
    try {
      const result = await routeDayRuns(dayId, runsWithHotel, {
        assignments: state.assignments || {},
        viasByDay,
        defaultMode: day?.default_transport_mode || profile,
        tripId: state.trip?.id ?? null,
        distanceUnit,
        signal: controller.signal,
      })
      if (!controller.signal.aborted) { setRoute(result.polylines); setRouteWalking(result.walking); setRouteSegments(result.legs); setRouteVias(result.vias) }
    } catch (err: unknown) {
      // Aborted (day changed) — newer call owns the state. Anything else: keep straight lines.
      if (!(err instanceof Error) || err.name !== 'AbortError') { setRouteSegments([]); setRouteVias([]) }
    }
  }, [enabled, profile, accommodations, optimizeFromAccommodation, distanceUnit, selectedDayDefaultMode, mirrorServiceStops, toursEnabled, places, viasByDay, tourStageStops, includeLocatedBookings])

  const transportSignature = useTransportSignature(reservationsForSignature, selectedDayId, includeLocatedBookings)

  // Recalculate when assignments or transport positions for the SELECTED day change
  const selectedDayAssignments = selectedDayId ? tripStore.assignments?.[String(selectedDayId)] : null
  useEffect(() => {
    if (!selectedDayId) { setRoute(null); setRouteWalking([]); setRouteSegments([]); setRouteVias([]); return }
    updateRouteForDay(selectedDayId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDayId, selectedDayAssignments, transportSignature, enabled, profile, accommodations, optimizeFromAccommodation, distanceUnit, selectedDayDefaultMode, mirrorServiceStops, toursEnabled, places, viaKey, tourStageStops, includeLocatedBookings])

  return { route, routeWalking, routeSegments, routeVias, routeInfo, setRoute, setRouteInfo, updateRouteForDay }
}

function useTransportSignature(reservationsForSignature: TripStoreState['reservations'], selectedDayId: number | null, includeLocatedBookings?: boolean) {
  // Stable signature for transport reservations on the selected day — changes when a transport
  // is added, removed, or repositioned, ensuring route recalc fires even on transport-only reorders.
  return useMemo(() => {
    if (!selectedDayId) return ''
    return reservationsForSignature
      .filter(r => TRANSPORT_TYPES.includes(r.type) || (includeLocatedBookings && r.place_id != null))
      .map(r => {
        const pos = r.day_positions?.[selectedDayId] ?? r.day_positions?.[String(selectedDayId)] ?? r.day_plan_position
        // Include endpoints so adding/moving a departure/arrival location re-routes.
        const eps = (r.endpoints || []).map(e => `${e.role}@${e.lat ?? ''},${e.lng ?? ''}`).join(';')
        return `${r.id}:${r.type}:${r.place_id ?? ''}:${r.assignment_id ?? ''}:${r.day_id ?? ''}:${r.end_day_id ?? ''}:${r.reservation_time ?? ''}:${r.reservation_end_time ?? ''}:${pos ?? ''}:${eps}`
      })
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .join('|')
  }, [reservationsForSignature, selectedDayId, includeLocatedBookings])
}
