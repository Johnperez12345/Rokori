// Where people download the Android app (the GitHub Action publishes the APK to this release).
export const APK_URL = "https://github.com/Johnperez12345/Rokori/releases/latest";
// Custom link that opens the installed app straight into a game.
export const appLink = (path: string) => `rokori://${path.replace(/^\//, "")}`;
