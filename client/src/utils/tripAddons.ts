import type { TripAddon } from '@trek/shared';

/**
 * Whether an addon applies to one trip.
 *
 * The trip's own list says it for every trip addon (lists, costs, files, collab,
 * road trip, tours), the owner's choice or the instance switch, whichever the
 * server worked out. An addon the list does not name (an integration such as
 * Dawarich, or any addon while the list is not known yet) follows the
 * instance switch the caller passes in.
 */
export function tripAddonEnabled(
  tripAddons: readonly TripAddon[] | null | undefined,
  addonId: string,
  instanceEnabled: boolean
): boolean {
  const own = tripAddons?.find((addon) => addon.id === addonId);
  return own ? own.enabled : instanceEnabled;
}

/**
 * What the planner shows while neither the trip's list nor the instance's is
 * known (offline on a trip the device never read the addons of): the core
 * sections on, the rest off, as the planner always guessed.
 */
const WHEN_UNKNOWN: Readonly<Record<string, boolean>> = {
  packing: true,
  budget: true,
  documents: true,
  collab: false,
  roadtrip: false,
  tours: false,
  dawarich: false,
};

/**
 * The addons the trip planner shows for one trip: each trip addon as the trip's
 * list says, the rest (and every one while that list is unknown) as the instance
 * has it, and the planner's guess while the instance's list is unknown too.
 */
export function plannerAddonsOf(
  tripAddons: readonly TripAddon[] | null | undefined,
  instance: { addons: readonly { id: string; enabled: boolean }[]; known: boolean }
): Record<string, boolean> {
  const instanceOn = (id: string) =>
    instance.known ? instance.addons.some((a) => a.id === id && a.enabled) : !!WHEN_UNKNOWN[id];
  return Object.fromEntries(
    Object.keys(WHEN_UNKNOWN).map((id) => [id, tripAddonEnabled(tripAddons, id, instanceOn(id))])
  );
}
