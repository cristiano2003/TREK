import type { Trip } from '@trek/shared';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { resumeSession, signIn, signOut } from './api/auth';
import { trekApi } from './api/trek';
import { useChatStore } from './assistant/chatStore';
import { t } from './i18n';
import { AssistantScreen } from './screens/AssistantScreen';
import { FONT_FILES, TYPE } from './theme/type';
import { useTheme } from './theme/theme';
import { useTripStore } from './trip/tripStore';
import { T } from './ui/primitives';

export interface Launch {
  email: string;
  password: string;
  tripId: number | null;
}

type Route = { name: 'boot' } | { name: 'login'; error: string | null } | { name: 'trips' } | { name: 'assistant'; tripId: number };

function Centered({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.centered, { backgroundColor: theme.m.bg }]}>{children}</View>;
}

function Login({ error, onSignedIn }: { error: string | null; onSignedIn: () => void }) {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(error);
  const submit = async () => {
    setBusy(true);
    setFailed(null);
    try {
      await signIn(email.trim(), password);
      onSignedIn();
    } catch {
      setFailed(t('login.error'));
    } finally {
      setBusy(false);
    }
  };
  const input = [TYPE.body(), styles.input, { color: theme.content.DEFAULT, backgroundColor: theme.surface.card, borderColor: theme.edge.faint }];
  return (
    <Centered>
      <View style={styles.form}>
        <T style={[TYPE.body(600), { fontSize: 24, lineHeight: 30, color: theme.m.ink }]}>{t('login.title')}</T>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t('login.emailPlaceholder')}
          placeholderTextColor={theme.content.faint}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          style={input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor={theme.content.faint}
          secureTextEntry
          autoComplete="password"
          onSubmitEditing={() => void submit()}
          style={input}
        />
        {failed && <T style={[TYPE.caption(), { color: theme.danger.DEFAULT }]}>{failed}</T>}
        <Pressable
          accessibilityRole="button"
          disabled={busy || !email || !password}
          onPress={() => void submit()}
          style={[styles.primary, { backgroundColor: theme.accent.DEFAULT }, (busy || !email || !password) && { opacity: 0.5 }]}
        >
          {busy ? <ActivityIndicator color={theme.accent.text} /> : <T style={[TYPE.body(600), { color: theme.accent.text }]}>{t('login.signIn')}</T>}
        </Pressable>
      </View>
    </Centered>
  );
}

function TripList({ onOpen, onSignOut }: { onOpen: (tripId: number) => void; onSignOut: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  useEffect(() => {
    void trekApi.trips().then(setTrips, () => setTrips([]));
  }, []);
  return (
    <View style={[styles.flex1, { backgroundColor: theme.m.bg, paddingTop: insets.top + 12 }]}>
      <View style={styles.listHead}>
        <T style={[TYPE.body(600), { fontSize: 24, lineHeight: 30, color: theme.m.ink }]}>{t('dashboard.title')}</T>
        <Pressable accessibilityRole="button" onPress={onSignOut}>
          <T style={[TYPE.caption(500), { color: theme.m.muted }]}>{t('nav.logout')}</T>
        </Pressable>
      </View>
      {trips === null ? (
        <ActivityIndicator style={styles.flex1} />
      ) : (
        <FlatList
          data={trips}
          keyExtractor={(trip) => String(trip.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<T style={[TYPE.body(), { color: theme.m.muted }]}>{t('dashboard.emptyTitle')}</T>}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => onOpen(item.id)}
              style={[styles.tripRow, { backgroundColor: theme.surface.card, borderColor: theme.edge.faint }]}
            >
              <View style={styles.flex1}>
                <T numberOfLines={1} style={[TYPE.body(600), { color: theme.content.DEFAULT }]}>
                  {item.title}
                </T>
                {item.start_date ? (
                  <T style={[TYPE.caption(), { color: theme.content.muted }]}>
                    {item.start_date} – {item.end_date ?? ''}
                  </T>
                ) : null}
              </View>
              <ChevronRight size={18} color={theme.content.faint} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

function TripAssistant({ tripId, onClose }: { tripId: number; onClose: () => void }) {
  const theme = useTheme();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    useTripStore.getState().clear();
    void Promise.all([useTripStore.getState().load(tripId), useChatStore.getState().resume(tripId)]).then(
      () => alive && setReady(true),
      () => alive && setFailed(true)
    );
    return () => {
      alive = false;
    };
  }, [tripId]);
  if (failed) {
    return (
      <Centered>
        <T style={[TYPE.body(), { color: theme.m.ink }]}>{t('assistant.error.generic')}</T>
      </Centered>
    );
  }
  if (!ready) return <Centered>{null}</Centered>;
  return <AssistantScreen tripId={tripId} onClose={onClose} />;
}

function Root({ launch }: { launch: Launch | null }) {
  const theme = useTheme();
  const [route, setRoute] = useState<Route>({ name: 'boot' });

  const boot = useCallback(async () => {
    if (launch?.email) {
      try {
        if (!(await resumeSession(launch.email))) await signIn(launch.email, launch.password);
        setRoute(launch.tripId ? { name: 'assistant', tripId: launch.tripId } : { name: 'trips' });
      } catch {
        setRoute({ name: 'login', error: t('login.error') });
      }
      return;
    }
    const user = await resumeSession().catch(() => null);
    setRoute(user ? (launch?.tripId ? { name: 'assistant', tripId: launch.tripId } : { name: 'trips' }) : { name: 'login', error: null });
  }, [launch]);

  useEffect(() => {
    void boot();
  }, [boot]);

  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {route.name === 'boot' && <Centered>{null}</Centered>}
      {route.name === 'login' && <Login error={route.error} onSignedIn={() => setRoute({ name: 'trips' })} />}
      {route.name === 'trips' && (
        <TripList
          onOpen={(tripId) => setRoute({ name: 'assistant', tripId })}
          onSignOut={() => void signOut().then(() => setRoute({ name: 'login', error: null }))}
        />
      )}
      {route.name === 'assistant' && <TripAssistant tripId={route.tripId} onClose={() => setRoute({ name: 'trips' })} />}
    </>
  );
}

export function NativeApp({ launch }: { launch: Launch | null }) {
  const [fontsLoaded] = useFonts(FONT_FILES);
  return <SafeAreaProvider>{fontsLoaded ? <Root launch={launch} /> : null}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  form: { width: '100%', paddingHorizontal: 24, gap: 12 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  primary: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  tripRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
});
