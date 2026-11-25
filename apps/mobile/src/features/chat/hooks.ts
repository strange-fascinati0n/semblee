import {
  ConversationDetail,
  ConversationListResponse,
  MessageInput,
  OkResponse,
} from '@semblee/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner-native';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { haptic } from '@/lib/motion';
import { queryClient } from '@/lib/query';

/** My chats; refreshed every 30 s and whenever a push arrives. */
export function useConversations() {
  return useApi(['conversations'], '/api/conversations', ConversationListResponse, {
    refetchInterval: 30_000,
  });
}

/** An open chat polls every 5 s while it's on screen. */
export function useConversation(id: string) {
  return useApi(['conversation', id], `/api/conversations/${id}/messages`, ConversationDetail, {
    refetchInterval: 5_000,
  });
}

/** Sending refreshes just this chat and the badges, not every query on screen. */
export function useSendMessage(id: string, onSent: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      api(`/api/conversations/${id}/messages`, OkResponse, {
        method: 'POST',
        body: MessageInput.parse({ text }),
      }),
    onSuccess: () => {
      onSent();
      void client.invalidateQueries({ queryKey: ['conversation', id] });
      void client.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (error) => {
      haptic.error();
      toast.error(errorMessage(error));
    },
  });
}

/** Marks the chat read, then refreshes the list and the unread badges. */
export async function markRead(id: string) {
  await api(`/api/conversations/${id}/read`, OkResponse, { method: 'POST' }).catch(() => undefined);
  void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  void queryClient.invalidateQueries({ queryKey: ['live'] });
}
