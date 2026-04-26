/**
 * Side effects run at entry after `react-native-reanimated` in `app/_layout.tsx`.
 * Keep this module side-effect only (import for execution, not re-exports).
 */

if (__DEV__) {
  // Useful when tracing native boot order vs JS bundle eval.
  console.log("[HRT] startup instrumentation loaded");
}
