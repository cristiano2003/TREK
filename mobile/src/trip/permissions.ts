import { evaluatePermission, type PermissionKey, type PermissionLevel, type Trip } from '@trek/shared';

export type PermissionLevels = Partial<Record<PermissionKey, PermissionLevel>>;

export interface PermissionUser {
  id: number;
  role: string;
}

export function canDo(action: PermissionKey, levels: PermissionLevels, user: PermissionUser, trip: Trip): boolean {
  const level = levels[action];
  if (!level) return true;
  const isOwner = trip.is_owner === 1 || trip.user_id === user.id;
  return evaluatePermission(level, { isAdmin: user.role === 'admin', isOwner, isMember: !isOwner });
}
