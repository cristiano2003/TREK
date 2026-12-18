import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { TREK_ORIGIN } from '../config';

interface Props {
  path: string;
  email: string;
  password: string;
}

export function ReferenceWeb({ path, email, password }: Props) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch(`${TREK_ORIGIN}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, remember: true }),
      credentials: 'include',
    }).then(() => setReady(true));
  }, [email, password]);

  return (
    <View style={styles.root}>
      {ready && (
        <WebView
          source={{ uri: TREK_ORIGIN + path }}
          sharedCookiesEnabled
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          bounces={false}
          style={styles.root}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
