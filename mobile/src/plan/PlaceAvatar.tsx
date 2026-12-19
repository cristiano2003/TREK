import type { Place } from '@trek/shared';
import { getCategoryIcon } from '@trek/web/components/shared/categoryIcons';
import { memo, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { api, authHeaders } from '../api/http';
import { TREK_ORIGIN } from '../config';

type AvatarPlace = Pick<Place, 'id' | 'name' | 'image_url' | 'google_place_id' | 'osm_id' | 'lat' | 'lng'>;

/** The photo each place resolves to, asked once per run: the web's photoService cache, without its canvas thumbnail. */
const photos = new Map<string, Promise<string | null>>();

function photoOf(place: AvatarPlace): Promise<string | null> {
  const photoId = place.google_place_id || place.osm_id;
  if (!photoId && !(place.lat && place.lng)) return Promise.resolve(null);
  const key = photoId || `${place.lat},${place.lng}`;
  let found = photos.get(key);
  if (!found) {
    const id = photoId || `coords:${place.lat}:${place.lng}`;
    const query = new URLSearchParams({ lat: String(place.lat ?? ''), lng: String(place.lng ?? ''), name: place.name });
    found = api<{ photoUrl?: string | null }>('GET', `/maps/place-photo/${encodeURIComponent(id)}?${query}`).then(
      (r) => r.photoUrl ?? null,
      () => null
    );
    photos.set(key, found);
  }
  return found;
}

/** A photo the server proxies is under /api and needs the account's token; another host's is fetched as is. */
const sourceOf = (url: string) =>
  url.startsWith('/') ? { uri: `${TREK_ORIGIN}${url}`, headers: authHeaders() } : { uri: url };

/**
 * The round picture of a place (the web's components/shared/PlaceAvatar): its own
 * image, else the photo the server finds for it, else its category's icon on the
 * category's colour.
 */
export const PlaceAvatar = memo(function PlaceAvatar({
  place,
  size,
  category,
  photosEnabled,
}: {
  place: AvatarPlace;
  size: number;
  category: { color?: string | null; icon?: string | null } | null;
  photosEnabled: boolean;
}) {
  const [src, setSrc] = useState<string | null>(place.image_url || null);
  useEffect(() => {
    if (place.image_url) {
      setSrc(place.image_url);
      return;
    }
    if (!photosEnabled) return;
    let alive = true;
    void photoOf(place).then((url) => alive && setSrc(url));
    return () => {
      alive = false;
    };
  }, [place, photosEnabled]);
  const Icon = getCategoryIcon(category?.icon);
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: category?.color || '#6366f1' };
  return (
    <View style={[styles.box, box]}>
      {src ? (
        <Image source={sourceOf(src)} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setSrc(null)} />
      ) : (
        <Icon size={Math.round(size * 0.46)} strokeWidth={1.8} color="rgba(255,255,255,0.92)" />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
