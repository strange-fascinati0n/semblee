import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { TextClassContext } from '@/components/ui/text';
import { haptic as haptics, type HapticKind } from '@/lib/motion';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { Platform } from 'react-native';

const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row items-center justify-center gap-2 rounded-control shadow-none',
    Platform.select({
      web: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap outline-none transition-all focus-visible:ring-[3px] disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    }),
  ),
  {
    variants: {
      variant: {
        default: cn(
          'bg-primary active:bg-primary/90 shadow-sm shadow-black/5',
          Platform.select({ web: 'hover:bg-primary/90' }),
        ),
        /** SEMBLEE red fill: onboarding progress only, never routine screens. */
        brand: 'bg-brand active:bg-brand/90',
        /** Drill blue: drills are never red, whatever the brand color is. */
        drill: 'bg-drill active:bg-drill/90 shadow-sm shadow-black/5',
        destructive: cn(
          'bg-destructive active:bg-destructive/90 shadow-sm shadow-black/5',
          Platform.select({
            web: 'hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
          }),
        ),
        outline: cn(
          'border-border bg-card active:bg-accent border shadow-sm shadow-black/5',
          Platform.select({
            web: 'hover:bg-accent dark:hover:bg-input/50',
          }),
        ),
        secondary: cn(
          'bg-secondary active:bg-secondary/80 shadow-sm shadow-black/5',
          Platform.select({ web: 'hover:bg-secondary/80' }),
        ),
        ghost: cn(
          'active:bg-accent',
          Platform.select({ web: 'hover:bg-accent dark:hover:bg-accent/50' }),
        ),
        link: '',
      },
      size: {
        default: cn('min-h-12 px-4 py-2', Platform.select({ web: 'has-[>svg]:px-3' })),
        sm: cn(
          'min-h-12 gap-1.5 rounded-control px-3',
          Platform.select({ web: 'has-[>svg]:px-2.5' }),
        ),
        lg: cn('min-h-14 rounded-control px-6', Platform.select({ web: 'has-[>svg]:px-4' })),
        icon: 'h-12 w-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

const buttonTextVariants = cva(
  cn(
    'text-foreground text-base font-semibold',
    Platform.select({ web: 'pointer-events-none transition-colors' }),
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-white',
        brand: 'text-brand-foreground',
        drill: 'text-white',
        outline: cn(
          'group-active:text-accent-foreground',
          Platform.select({ web: 'group-hover:text-accent-foreground' }),
        ),
        secondary: 'text-secondary-foreground',
        ghost: 'group-active:text-accent-foreground',
        link: cn(
          'text-brand group-active:underline',
          Platform.select({ web: 'underline-offset-4 hover:underline group-hover:underline' }),
        ),
      },
      size: {
        default: '',
        sm: '',
        lg: '',
        icon: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = ComponentProps<typeof AnimatedPressable> &
  VariantProps<typeof buttonVariants> & {
    /** Drawn at 20dp left of the label, in the label's color unless iconColor says otherwise. */
    icon?: LucideIcon;
    /** Drawn at 20dp right of the label, e.g. an arrow on actions that move forward. */
    iconRight?: LucideIcon;
    iconColor?: string;
    /** Off by default: only key actions buzz. Fires before onPress, so nothing waits. */
    haptic?: HapticKind;
  };

function Button({
  className,
  variant,
  size,
  icon: Icon,
  iconRight: IconRight,
  iconColor,
  haptic,
  onPress,
  children,
  ...props
}: ButtonProps) {
  const theme = useTheme();
  const color =
    iconColor ??
    (variant === 'destructive' || variant === 'drill'
      ? '#FFFFFF'
      : variant === 'brand'
        ? theme.onBrand
        : variant === 'link'
          ? theme.brand
          : !variant || variant === 'default'
            ? theme.onPrimary
            : theme.text);
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <AnimatedPressable
        className={cn(props.disabled && 'opacity-50', buttonVariants({ variant, size }), className)}
        role="button"
        onPress={
          onPress &&
          ((event) => {
            if (haptic) haptics[haptic]();
            onPress(event);
          })
        }
        {...props}
      >
        {(state) => (
          <>
            {Icon ? <Icon size={20} color={color} /> : null}
            {typeof children === 'function' ? children(state) : children}
            {IconRight ? <IconRight size={20} color={color} /> : null}
          </>
        )}
      </AnimatedPressable>
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
