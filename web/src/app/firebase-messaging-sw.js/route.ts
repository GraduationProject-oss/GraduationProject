/**
 * The Firebase Messaging service worker (WEB-05). It is generated so the public Firebase web
 * configuration comes from NEXT_PUBLIC_* environment values instead of a committed file. The
 * dashboard verifies the session before showing the request a notification opens. With Cache
 * Components the handler reads no request data, so it is prerendered at build time.
 */

const FIREBASE_VERSION = "12.19.0";

export function GET() {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  };
  const script = `
importScripts("https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-messaging-compat.js");
const config = ${JSON.stringify(config)};
// The SDK shows background notifications and opens webpush.fcm_options.link (the inbox request) on click.
if (config.apiKey && config.projectId) {
  firebase.initializeApp(config);
  firebase.messaging();
}
`;
  return new Response(script, {
    headers: { "Content-Type": "application/javascript; charset=utf-8", "Service-Worker-Allowed": "/", "Cache-Control": "no-cache" },
  });
}
