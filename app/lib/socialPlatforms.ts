/** Stable ids stored on `QuickNode.socialPlatform` for board + Today rows. */
export const SOCIAL_PLATFORM_IDS = [
  "whatsapp",
  "instagram",
  "facebook",
  "messenger",
  "telegram",
  "tiktok",
  "x",
  "discord",
  "snapchat",
  "linkedin",
] as const;

export type SocialPlatformId = (typeof SOCIAL_PLATFORM_IDS)[number];

export const SOCIAL_PLATFORM_META: Record<
  SocialPlatformId,
  { label: string; searchText: string }
> = {
  whatsapp: { label: "WhatsApp", searchText: "whatsapp meta chat message" },
  instagram: { label: "Instagram", searchText: "instagram photo reels" },
  facebook: { label: "Facebook", searchText: "facebook meta social" },
  messenger: { label: "Messenger", searchText: "messenger facebook chat" },
  telegram: { label: "Telegram", searchText: "telegram chat secure" },
  tiktok: { label: "TikTok", searchText: "tiktok video short" },
  x: { label: "X", searchText: "x twitter post social" },
  discord: { label: "Discord", searchText: "discord server chat voice" },
  snapchat: { label: "Snapchat", searchText: "snapchat streak photo" },
  linkedin: { label: "LinkedIn", searchText: "linkedin work network" },
};

export function socialPlatformLabel(id: string | undefined): string {
  if (!id) return "Social";
  const m = SOCIAL_PLATFORM_META[id as SocialPlatformId];
  return m?.label ?? "Social";
}
