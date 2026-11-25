import { z } from 'zod';

const date = z.coerce.date();

export const CONVERSATION_KINDS = ['direct', 'class', 'staff'] as const;
export type ConversationKind = (typeof CONVERSATION_KINDS)[number];

export const MESSAGE_MAX = 1000;

/** Text only in v1: no photos or files, no edits or deletes. */
export const MessageInput = z.object({
  text: z.string().trim().min(1).max(MESSAGE_MAX),
});
export type MessageInput = z.infer<typeof MessageInput>;

export const StartConversationInput = z.object({ userId: z.string().min(1).max(64) });

export const REPORT_REASONS = ['inappropriate', 'bullying', 'unsafe', 'other'] as const;
export const REPORT_REASON_LABELS: Record<(typeof REPORT_REASONS)[number], string> = {
  inappropriate: 'Inappropriate',
  bullying: 'Bullying',
  unsafe: 'Someone may be unsafe',
  other: 'Something else',
};
export const ChatReportInput = z.object({ reason: z.enum(REPORT_REASONS) });

export const AnnouncementReplyInput = MessageInput;

export const ConversationItem = z.object({
  id: z.string(),
  kind: z.enum(CONVERSATION_KINDS),
  title: z.string(),
  subtitle: z.string().nullable(),
  lastMessage: z.object({ text: z.string(), senderName: z.string(), createdAt: date }).nullable(),
  unread: z.number(),
  readOnly: z.boolean(),
  /** Chats with a student show the "can be reviewed if reported" notice. */
  includesStudent: z.boolean(),
});
export type ConversationItem = z.infer<typeof ConversationItem>;

export const ConversationListResponse = z.object({ conversations: z.array(ConversationItem) });

export const MessageQuote = z.object({
  announcementId: z.string(),
  className: z.string(),
  text: z.string(),
});

export const MessageItem = z.object({
  id: z.string(),
  senderId: z.string(),
  senderName: z.string(),
  text: z.string(),
  createdAt: date,
  mine: z.boolean(),
  quote: MessageQuote.nullable(),
});
export type MessageItem = z.infer<typeof MessageItem>;

export const ConversationDetail = z.object({
  conversation: ConversationItem,
  /** Oldest first. */
  messages: z.array(MessageItem),
});
export type ConversationDetail = z.infer<typeof ConversationDetail>;

export const ChatPerson = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(['student', 'teacher', 'admin']),
  /** Class for a student, advisory class for a teacher. */
  detail: z.string().nullable(),
});
export type ChatPerson = z.infer<typeof ChatPerson>;

export const ChatPeopleResponse = z.object({ people: z.array(ChatPerson) });

export const OpenConversationResponse = z.object({ conversationId: z.string() });

export const ChatReportItem = z.object({
  id: z.string(),
  conversationId: z.string(),
  title: z.string(),
  reason: z.enum(REPORT_REASONS),
  createdAt: date,
  reviewedAt: date.nullable(),
});
export type ChatReportItem = z.infer<typeof ChatReportItem>;

export const ChatReportListResponse = z.object({ reports: z.array(ChatReportItem) });

export const ReportedConversationResponse = z.object({
  report: ChatReportItem,
  title: z.string(),
  messages: z.array(MessageItem),
});
