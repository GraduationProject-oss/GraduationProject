import { readFileSync } from "node:fs";
import { GoogleAuth } from "google-auth-library";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import type { OwnerType } from "../../generated/prisma/client.js";

/**
 * Firebase Cloud Messaging through the HTTP v1 API (BE-07). Web Push and the Flutter app both
 * register FCM tokens, so one sender serves every platform. Disabled when no service account is set.
 */
let client: { auth: GoogleAuth; projectId: string } | null | undefined;

function fcm() {
  if (client !== undefined) return client;
  client = null;
  if (!env.FCM_SERVICE_ACCOUNT_PATH) return client;
  try {
    const account = JSON.parse(readFileSync(env.FCM_SERVICE_ACCOUNT_PATH, "utf8")) as { project_id: string };
    client = {
      projectId: account.project_id,
      auth: new GoogleAuth({ keyFile: env.FCM_SERVICE_ACCOUNT_PATH, scopes: ["https://www.googleapis.com/auth/firebase.messaging"] }),
    };
  } catch (err) {
    logger.error({ err }, "FCM service account could not be read; Push is disabled");
  }
  return client;
}

export const pushConfigured = () => Boolean(fcm());

export interface PushMessage {
  title: string;
  body: string;
  link: string;
  data: Record<string, string>;
}

/** Sends to every active token of one owner. Succeeds when at least one device accepted the message. */
export async function sendPush(ownerType: OwnerType, ownerId: string, message: PushMessage): Promise<boolean> {
  const sender = fcm();
  if (!sender) return false;
  const tokens = await prisma.deviceToken.findMany({ where: { ownerType, ownerId, isActive: true } });
  if (tokens.length === 0) return false;
  const accessToken = await sender.auth.getAccessToken();
  let delivered = false;
  for (const { token } of tokens) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sender.projectId}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({ message: {
        token,
        notification: { title: message.title, body: message.body },
        data: { ...message.data, link: message.link },
        webpush: { fcm_options: { link: message.link } },
      } }),
    }).catch(() => null);
    if (res?.ok) delivered = true;
    else if (res && (res.status === 404 || res.status === 400)) {
      // UNREGISTERED or INVALID_ARGUMENT: FCM no longer accepts this token, so stop using it.
      await prisma.deviceToken.updateMany({ where: { token }, data: { isActive: false } });
    }
  }
  return delivered;
}
