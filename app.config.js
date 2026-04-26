 
const appJson = require("./app.json");

const SUFFIX = ".apps.googleusercontent.com";

/** Must match `googleOAuthReversedClientScheme` in `app/lib/googleAuthConfig.ts` (Node cannot require .ts here). */
function reversedGoogleScheme(clientId) {
  if (!clientId || !clientId.endsWith(SUFFIX)) return null;
  const body = clientId.slice(0, -SUFFIX.length);
  return body ? `com.googleusercontent.apps.${body}` : null;
}

/**
 * Dynamic Expo config: registers Google's reversed client URL scheme so OAuth
 * can return to the app after `com.googleusercontent.apps.*:/oauthredirect`.
 * Loads the same env vars as the JS bundle (`EXPO_PUBLIC_*`).
 */
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
const iosGoogleScheme = reversedGoogleScheme(iosClientId);
const androidGoogleScheme = reversedGoogleScheme(androidClientId);

const existingIosUrlTypes = appJson.expo?.ios?.infoPlist?.CFBundleURLTypes;
const existingAndroidFilters = appJson.expo?.android?.intentFilters;

module.exports = {
  expo: {
    ...appJson.expo,
    ios: {
      ...appJson.expo.ios,
      infoPlist: {
        ...appJson.expo.ios?.infoPlist,
        ...(iosGoogleScheme
          ? {
              CFBundleURLTypes: [
                ...(Array.isArray(existingIosUrlTypes) ? existingIosUrlTypes : []),
                { CFBundleURLSchemes: [iosGoogleScheme] },
              ],
            }
          : {}),
      },
    },
    android: {
      ...appJson.expo.android,
      ...(androidGoogleScheme
        ? {
            intentFilters: [
              ...(Array.isArray(existingAndroidFilters) ? existingAndroidFilters : []),
              {
                action: "VIEW",
                autoVerify: true,
                data: [{ scheme: androidGoogleScheme }],
                category: ["BROWSABLE", "DEFAULT"],
              },
            ],
          }
        : {}),
    },
  },
};
