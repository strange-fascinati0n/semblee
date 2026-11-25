import { useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { ScrollRegistryContext } from '@/components/screen';
import { useOptionalTour } from './tour-provider';

/** Wraps a real control so the tour can find, scroll to and measure it. Adds no behaviour. */
export function TourTarget({
  id,
  style,
  children,
}: {
  id: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const tour = useOptionalTour();
  const scroll = useContext(ScrollRegistryContext);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const register = tour?.register;

  useEffect(() => {
    if (!register) return;
    if (ref.current) register(id, { view: ref.current, scroll });
    return () => register(id, null);
  }, [id, register, scroll]);

  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
