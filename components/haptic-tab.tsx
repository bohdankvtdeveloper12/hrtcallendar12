import { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import { ImpactFeedbackStyle } from 'expo-haptics';
import { appHaptics } from '@/lib/appHaptics';

export function HapticTab(props: BottomTabBarButtonProps) {
  return (
    <PlatformPressable
      {...props}
      onPressIn={(ev) => {
        void appHaptics.impactAsync(ImpactFeedbackStyle.Light);
        props.onPressIn?.(ev);
      }}
    />
  );
}
