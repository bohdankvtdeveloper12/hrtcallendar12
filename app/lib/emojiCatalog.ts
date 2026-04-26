/**
 * Curated emoji set for the Plan board (flat grid; search in modal filters this list).
 * Add blocks here to grow the pick surface without a heavy npm emoji DB.
 */
/** Shown as the “Emoji” type glyph before the user picks a specific character (Apple “face.smiling” spirit). */
export const EMOJI_QUICK_TYPE_GLYPH = "😊";

export const EMOJI_CATEGORIES: { id: string; label: string; emojis: string[] }[] = [
  {
    id: "smileys",
    label: "Smileys",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "🥹", "😂", "🤣", "☺️", "😊",
      "😇", "🙂", "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚",
      "😋", "😛", "😜", "🤪", "😝", "🤑", "🤗", "🤭", "🫢", "🫣",
      "🤫", "🤔", "🫡", "🤐", "🤨", "😐", "😑", "😶", "🫥", "😶‍🌫️",
      "😏", "😒", "🙄", "😬", "😮‍💨", "🤥", "😪", "😴", "🥱", "🫤",
    ],
  },
  {
    id: "hearts",
    label: "Hearts",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🤎", "🖤", "🤍", "♥️",
      "💘", "💝", "💖", "💗", "💓", "💞", "💕", "💟", "♡", "💔",
    ],
  },
  {
    id: "gestures",
    label: "Gestures",
    emojis: [
      "👋", "🤚", "🖐️", "✋", "🖖", "👌", "🤌", "🤏", "✌️", "🤞",
      "🫰", "🤟", "🤘", "🤙", "👈", "👉", "👆", "🖕", "👇", "☝️",
      "👍", "👎", "✊", "👊", "🤛", "🤜", "👏", "🙌", "🫶", "👐",
    ],
  },
  {
    id: "nature",
    label: "Nature",
    emojis: [
      "🌱", "🌿", "🍀", "🌳", "🌲", "🌴", "🌵", "🌷", "🌸", "🌹",
      "🌺", "🌻", "🌼", "🌙", "⭐", "🌟", "✨", "☀️", "🌈", "☁️",
      "🦋", "🐝", "🐢", "🦊", "🐱", "🐶", "🦁", "🐻", "🦉", "🐣",
    ],
  },
  {
    id: "food",
    label: "Food",
    emojis: [
      "🍎", "🍋", "🍊", "🍇", "🫐", "🥑", "🥕", "🥦", "🥗", "🍱",
      "🍲", "🥘", "🍳", "🥚", "🥖", "🥐", "🥯", "🥞", "🧀", "🥛",
      "🍯", "🍵", "☕", "🫖", "🍪", "🧁", "🍫", "🍿", "🥨", "🥜",
    ],
  },
  {
    id: "activity",
    label: "Activity",
    emojis: [
      "🏃", "🚴", "🧘", "🧗", "⛷️", "🏊", "🤸", "🏋️", "⛹️", "🎯",
      "🎨", "🎭", "🎬", "🎮", "🎧", "🎵", "🎸", "🥁", "🎹", "📷",
    ],
  },
  {
    id: "objects",
    label: "Objects",
    emojis: [
      "📝", "✏️", "📌", "📍", "📎", "✂️", "🗂️", "📁", "🔑", "🪪",
      "⏰", "⌛", "🔔", "💡", "🔦", "🪫", "🔋", "💻", "📱", "⌚",
      "🎁", "🎀", "🧸", "🧩", "🧿", "🔮", "📿", "🧷", "🧵", "🧶",
    ],
  },
  {
    id: "symbols",
    label: "Symbols",
    emojis: [
      "✅", "❌", "⭕", "❓", "❕", "💯", "♾️", "〽️", "🆕", "🆗",
      "🎵", "♻️", "☯️", "🛐", "⚧️", "🚻", "🪷", "☮️", "🕊️", "🏳️‍🌈",
    ],
  },
];

export const EMOJI_FLAT: string[] = EMOJI_CATEGORIES.flatMap((c) => c.emojis);
