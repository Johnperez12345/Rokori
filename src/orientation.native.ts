// Android / iOS: turn the phone sideways while you are in a game, back to upright in the menus.
// `expo-screen-orientation` is installed by the GitHub Action (npx expo install), so it is
// loaded defensively: if it is ever missing the game still works, it just doesn't rotate.
type SO = {
  lockAsync: (o: number) => Promise<void>;
  OrientationLock: { LANDSCAPE: number; PORTRAIT_UP: number };
};
let SO: SO | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  SO = require("expo-screen-orientation") as SO;
} catch {
  SO = null;
}

export async function lockLandscape() {
  try {
    await SO?.lockAsync(SO.OrientationLock.LANDSCAPE);
  } catch {}
}
export async function lockPortrait() {
  try {
    await SO?.lockAsync(SO.OrientationLock.PORTRAIT_UP);
  } catch {}
}
