import React, { useRef } from "react";
import { Animated, Platform, Pressable as RNPressable, PressableProps, StyleProp, View, ViewStyle } from "react-native";

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

type Props = PressableProps & {
  /** how small the button gets while it is held down (default 0.94) */
  scaleTo?: number;
  /** turn the animation off (full-screen backdrops, etc.) */
  noAnim?: boolean;
};

/**
 * Drop-in replacement for react-native's Pressable: every button squishes a little
 * while it is held and springs back when released (like the Roblox app).
 */
export const Pressable = React.forwardRef<View, Props>(function Pressable({ scaleTo = 0.94, noAnim, style, onPressIn, onPressOut, ...rest }, ref) {
  const p = useRef(new Animated.Value(0)).current;
  const native = Platform.OS !== "web";
  if (noAnim) return <RNPressable ref={ref} style={style} onPressIn={onPressIn} onPressOut={onPressOut} {...rest} />;

  const resolved = (typeof style === "function" ? style({ pressed: false }) : style) as StyleProp<ViewStyle>;
  return (
    <AnimatedPressable
      ref={ref as never}
      {...rest}
      onPressIn={(e) => {
        Animated.spring(p, { toValue: 1, speed: 60, bounciness: 0, useNativeDriver: native }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(p, { toValue: 0, speed: 24, bounciness: 12, useNativeDriver: native }).start();
        onPressOut?.(e);
      }}
      style={[resolved, { transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) }], opacity: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) }]}
    />
  );
});
