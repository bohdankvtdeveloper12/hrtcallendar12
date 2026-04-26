/**
 * App theme: semantic tokens (shadcn-aligned) → surfaces, glass, ink, shadows.
 * Use `usePalette()` in UI; static `theme` is light fallback for non-hook contexts.
 */
import { buildAppTheme, type AppTheme } from "./designTokens";

export const theme = buildAppTheme("light");
export const themeDark = buildAppTheme("dark");

export type { AppTheme };

export const pharmacy = theme;

export { buildAppTheme, semanticDark, semanticLight } from "./designTokens";

export default function ThemeRouteStub() {
  return null;
}
