import { cssInterop } from 'nativewind';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

// Third-party views only understand className once they are registered here.
cssInterop(GestureHandlerRootView, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });
