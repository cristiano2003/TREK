import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

import { ReferenceWeb } from './src/parity/ReferenceWeb';
import { WebInspect } from './src/parity/WebInspect';

export default function App() {
  const url = Linking.useLinkingURL();
  const params = url ? Linking.parse(url).queryParams ?? {} : {};
  const str = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : '');

  if (str('mode') === 'web') {
    return (
      <>
        <StatusBar style="auto" />
        <ReferenceWeb key={url} path={str('path')} email={str('email')} password={str('password')} />
      </>
    );
  }
  if (str('mode') === 'inspect') {
    return (
      <>
        <StatusBar style="auto" />
        <WebInspect
          key={url}
          path={str('path')}
          email={str('email')}
          password={str('password')}
          sink={str('sink') || 'http://127.0.0.1:3299/dump'}
          name={str('name') || 'dump'}
          delayMs={Number(str('delay') || 5000)}
          beforeScript={str('before')}
        />
      </>
    );
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>TREK</Text>
    </View>
  );
}
