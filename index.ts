import { registerRootComponent } from 'expo';
import { I18nManager } from 'react-native';

import App from './App';

// The app is in English, so keep its layout left-to-right on phones set to Hebrew.
// Hebrew text inside notes and names still reads right-to-left.
if (I18nManager.isRTL) I18nManager.forceRTL(false);
I18nManager.allowRTL(false);

registerRootComponent(App);
