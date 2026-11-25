import { cssInterop } from 'nativewind';
import type { ComponentProps } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { PRESS_SPRING } from '@/lib/motion';

const AnimatedBase = Animated.createAnimatedComponent(Pressable);

type PressableProps = Omit<ComponentProps<typeof Pressable>, 'style'>;

type Props = PressableProps & {
  className?: string;
  /** Plain or animated (useAnimatedStyle) styles. */
  style?: ComponentProps<typeof Animated.View>['style'];
  /** Filled in by NativeWind from className, kept apart from the animated style. */
  classStyle?: StyleProp<ViewStyle>;
  /** Defaults to 0.97; 1 turns the scale off. */
  pressScale?: number;
};

function PressableImpl({
  classStyle,
  style,
  onPressIn,
  onPressOut,
  pressScale = 0.97,
  ...props
}: Props) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const scales = !reduced && pressScale !== 1;

  return (
    <AnimatedBase
      {...props}
      style={[classStyle, style, animated]}
      // onPress is untouched, so nothing waits for the spring.
      onPressIn={(event: GestureResponderEvent) => {
        if (scales) scale.set(withSpring(pressScale, PRESS_SPRING));
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        if (scales) scale.set(withSpring(1, PRESS_SPRING));
        onPressOut?.(event);
      }}
    />
  );
}

// NativeWind writes className into classStyle, so the animated style never gets flattened.
cssInterop(PressableImpl, { className: 'classStyle' });

/** A Pressable that springs to 0.97 while held. Same props, same accessibility. */
export const AnimatedPressable = PressableImpl as (props: Props) => React.JSX.Element;

type MotionViewProps = ComponentProps<typeof Animated.View> & {
  className?: string;
  classStyle?: StyleProp<ViewStyle>;
};

function MotionViewImpl({ classStyle, style, ...props }: MotionViewProps) {
  return <Animated.View {...props} style={[classStyle, style]} />;
}

cssInterop(MotionViewImpl, { className: 'classStyle' });

/** Animated.View that also takes className; for entering/layout animations. */
export const MotionView = MotionViewImpl as (props: MotionViewProps) => React.JSX.Element;
