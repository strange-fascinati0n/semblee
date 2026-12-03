import { chunk } from '@semblee/shared';
import { and, eq, inArray, isNotNull, isNull, lt } from 'drizzle-orm';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import { env } from '@/env';
import { db } from './db';
import { device, pushDelivery } from './db/schema';

const expo = new Expo({ accessToken: env.EXPO_ACCESS_TOKEN });

export const PUSH_BATCH_SIZE = 100;

export type PushChannel =
  | 'alerts-v1'
  | 'ring-v1'
  | 'checkin-v1'
  | 'drills-v1'
  | 'general-v1'
  | 'messages-v1'
  | 'hazards-v1';

const SOUNDS: Record<PushChannel, string> = {
  /** Admins only; reuses the ring sound, so no new native asset. Ignores messages' quiet hours. */
  'hazards-v1': 'ring.wav',
  'alerts-v1': 'alarm.wav',
  'ring-v1': 'ring.wav',
  'checkin-v1': 'checkin.wav',
  'drills-v1': 'drill.wav',
  'general-v1': 'default',
  'messages-v1': 'default',
};

export type PushRequest = {
  kind:
    | 'alert'
    | 'ring'
    | 'announcement'
    | 'status'
    | 'request'
    | 'drill'
    | 'message'
    | 'report'
    | 'hazard';
  refId: string | null;
  userIds: string[];
  channelId: PushChannel;
  title: string;
  body: string;
  /** Never put locations, contacts or notes here. */
  data?: Record<string, string>;
};

function ticketFields(ticket: ExpoPushTicket | undefined) {
  if (!ticket) return { ticketStatus: 'missing', ticketId: null };
  if (ticket.status === 'ok') return { ticketStatus: 'ok', ticketId: ticket.id };
  return { ticketStatus: ticket.details?.error ?? 'error', ticketId: null };
}

/** Sends at high priority in batches of 100, recording one delivery row per device. */
export async function sendPush(request: PushRequest): Promise<number> {
  if (request.userIds.length === 0) return 0;
  const devices = await db
    .select({ id: device.id, token: device.expoPushToken })
    .from(device)
    .where(inArray(device.userId, request.userIds));

  const valid = devices.filter((d) => Expo.isExpoPushToken(d.token));
  if (valid.length === 0) return 0;

  const deliveries = await db
    .insert(pushDelivery)
    .values(valid.map((d) => ({ kind: request.kind, refId: request.refId, deviceId: d.id })))
    .returning({ id: pushDelivery.id, deviceId: pushDelivery.deviceId });
  const deliveryByDevice = new Map(deliveries.map((d) => [d.deviceId, d.id]));

  const messages = valid.map((d): ExpoPushMessage & { deliveryId: string } => ({
    deliveryId: deliveryByDevice.get(d.id)!,
    to: d.token,
    title: request.title,
    body: request.body,
    priority: 'high',
    channelId: request.channelId,
    sound: SOUNDS[request.channelId],
    data: { ...request.data, kind: request.kind, deliveryId: deliveryByDevice.get(d.id)! },
  }));

  await Promise.all(
    chunk(messages, PUSH_BATCH_SIZE).map(async (batch) => {
      const wire = batch.map(({ deliveryId: _omit, ...message }) => message);
      const tickets = await expo.sendPushNotificationsAsync(wire).catch(() => []);
      await Promise.all(
        batch.map((message, i) =>
          db
            .update(pushDelivery)
            .set(ticketFields(tickets[i]))
            .where(eq(pushDelivery.id, message.deliveryId)),
        ),
      );
    }),
  );
  return valid.length;
}

/** Called opportunistically from requests: there is no long-running job to do this. */
export async function checkPushReceipts(): Promise<void> {
  const cutoff = new Date(Date.now() - 60_000);
  const pending = await db
    .select({ id: pushDelivery.id, ticketId: pushDelivery.ticketId })
    .from(pushDelivery)
    .where(
      and(
        isNotNull(pushDelivery.ticketId),
        isNull(pushDelivery.receiptStatus),
        lt(pushDelivery.sentAt, cutoff),
      ),
    )
    .limit(PUSH_BATCH_SIZE);
  if (pending.length === 0) return;

  const receipts = await expo
    .getPushNotificationReceiptsAsync(pending.map((p) => p.ticketId!))
    .catch(() => null);
  if (!receipts) return;

  await Promise.all(
    pending.map((row) => {
      const receipt = receipts[row.ticketId!];
      if (!receipt) return null;
      const receiptStatus = receipt.status === 'ok' ? 'ok' : (receipt.details?.error ?? 'error');
      return db.update(pushDelivery).set({ receiptStatus }).where(eq(pushDelivery.id, row.id));
    }),
  );
}
