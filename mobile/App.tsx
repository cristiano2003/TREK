import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';

import { NativeApp } from './src/NativeApp';
import { CalibrateNative, CalibrateWeb } from './src/parity/Calibrate';
import { ReferenceWeb } from './src/parity/ReferenceWeb';
import { WebInspect } from './src/parity/WebInspect';

const PARITY = process.env.EXPO_PUBLIC_PARITY === '1';

export default function App() {
  const url = Linking.useLinkingURL();
  const params = PARITY && url ? Linking.parse(url).queryParams ?? {} : {};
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
  if (str('mode') === 'calnative') return <CalibrateNative key={url} />;
  if (str('mode') === 'calweb') return <CalibrateWeb key={url} fontOrigin={str('sink') || 'http://127.0.0.1:3299'} />;
  const trip = Number(str('trip'));
  return (
    <NativeApp
      key={url ?? 'home'}
      launch={
        str('mode') === 'native'
          ? {
              email: str('email'),
              password: str('password'),
              tripId: Number.isFinite(trip) && trip > 0 ? trip : null,
              // The parity capture names the screen; every capture before the plan was of the assistant.
              screen: str('screen') === 'plan' ? 'plan' : 'assistant',
            }
          : null
      }
    />
  );
}
