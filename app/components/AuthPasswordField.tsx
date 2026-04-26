import { Eye, EyeOff } from "lucide-react-native";
import { forwardRef, useMemo } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  View,
} from "react-native";

type ShellStyle = Pick<
  ViewStyle & TextStyle,
  | "borderRadius"
  | "borderWidth"
  | "borderColor"
  | "backgroundColor"
  | "minHeight"
  | "paddingHorizontal"
  | "paddingVertical"
  | "fontSize"
  | "fontWeight"
  | "color"
>;

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** Shown as hint text; default is “Password”. Use `""` to hide. */
  placeholder?: string;
  placeholderTextColor: string;
  /** Shown to assistive tech when `placeholder` is empty */
  inputAccessibilityLabel?: string;
  /** Style object from `authFieldShell()` — border/background/typography */
  shellStyle: ShellStyle;
  visible: boolean;
  onToggleVisible: () => void;
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  /** When false, hides the eye control (e.g. non-password fields) */
  showVisibilityToggle?: boolean;
  /** iOS: `PasswordRules` descriptor (see `AUTH_VALIDATION.iosPasswordRules`). */
  passwordRules?: TextInputProps["passwordRules"];
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  onBlur?: TextInputProps["onBlur"];
  blurOnSubmit?: TextInputProps["blurOnSubmit"];
} & Pick<
  TextInputProps,
  "autoCapitalize" | "autoCorrect" | "enterKeyHint" | "keyboardType"
>;

/**
 * Password / secure field with show–hide control (standard production pattern).
 */
const AuthPasswordField = forwardRef<TextInput, Props>(function AuthPasswordField(
  {
    value,
    onChangeText,
    placeholder = "Password",
    placeholderTextColor,
    inputAccessibilityLabel,
    shellStyle,
    visible,
    onToggleVisible,
    autoComplete,
    textContentType,
    showVisibilityToggle = true,
    passwordRules,
    returnKeyType = "done",
    onSubmitEditing,
    onBlur,
    blurOnSubmit,
    autoCapitalize,
    autoCorrect,
    enterKeyHint,
    keyboardType,
  },
  ref,
) {
  const iconTint =
    typeof shellStyle.color === "string" && shellStyle.color.length > 0
      ? shellStyle.color
      : "#3d3648";

  const rowStyle = useMemo(
    () => ({
      borderRadius: shellStyle.borderRadius,
      borderWidth: shellStyle.borderWidth,
      borderColor: shellStyle.borderColor,
      backgroundColor: shellStyle.backgroundColor,
      minHeight: shellStyle.minHeight,
      paddingLeft: shellStyle.paddingHorizontal,
      paddingRight: showVisibilityToggle ? 6 : shellStyle.paddingHorizontal,
    }),
    [shellStyle, showVisibilityToggle],
  );

  const inputTypography = useMemo(
    () => ({
      fontSize: shellStyle.fontSize,
      fontWeight: shellStyle.fontWeight as TextStyle["fontWeight"],
      color: shellStyle.color,
      paddingVertical: shellStyle.paddingVertical,
    }),
    [shellStyle],
  );

  // Toggling secureTextEntry (esp. with newPassword + passwordRules) can leave plain text invisible; remount fixes it.
  const textContentTypeResolved =
    Platform.OS === "ios" && visible
      ? ("none" as const)
      : textContentType;
  const passwordRulesResolved = !visible && passwordRules ? passwordRules : undefined;

  return (
    <View style={[styles.row, rowStyle as StyleProp<ViewStyle>]}>
      <TextInput
        ref={ref}
        key={visible ? "auth-pw-plain" : "auth-pw-masked"}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor}
        secureTextEntry={!visible}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        keyboardType={visible ? "default" : keyboardType}
        autoComplete={autoComplete}
        textContentType={textContentTypeResolved}
        passwordRules={passwordRulesResolved}
        returnKeyType={returnKeyType}
        enterKeyHint={enterKeyHint}
        onSubmitEditing={onSubmitEditing}
        onBlur={onBlur}
        blurOnSubmit={blurOnSubmit}
        style={[styles.input, inputTypography as TextStyle]}
        accessibilityLabel={inputAccessibilityLabel ?? (placeholder?.trim() ? placeholder : "Password")}
      />
      {showVisibilityToggle ? (
        <Pressable
          onPress={onToggleVisible}
          hitSlop={12}
          style={styles.toggle}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
        >
          {visible ? (
            <EyeOff size={22} color={iconTint} strokeWidth={2.2} />
          ) : (
            <Eye size={22} color={iconTint} strokeWidth={2.2} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
});

export default AuthPasswordField;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingRight: 6,
  },
  toggle: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
