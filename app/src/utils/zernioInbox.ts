/** Helpers for unified social inbox API responses returned by the connection edge function. */

export type ZernioInboxConversation = {
  id: string;
  platform?: string;
  accountId?: string;
  participantName?: string;
  participantPicture?: string | null;
  lastMessage?: string;
  updatedTime?: string;
  unreadCount?: number;
  status?: string;
};

export type ZernioInboxMessage = {
  id?: string;
  conversationId?: string;
  message?: string;
  senderName?: string;
  direction?: string;
  createdAt?: string;
};

const INBOX_PLATFORMS = new Set([
  "facebook",
  "instagram",
  "twitter",
  "bluesky",
  "reddit",
  "telegram",
]);

/**
 * Some networks use this placeholder when the participant username isn’t available; those threads
 * often can’t be replied to from here — hide them from the inbox list.
 */
export function isZernioInstagramUserPlaceholder(participantName: string | null | undefined): boolean {
  return participantName?.trim().toLowerCase() === "instagram user";
}

/** Map app account platform string to inbox API `platform` query value. */
export function zernioInboxPlatformFilter(platform: string): string | null {
  const p = platform.trim().toLowerCase();
  if (p === "x") return "twitter";
  if (INBOX_PLATFORMS.has(p)) return p;
  return null;
}

function unwrapProxyData(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;
  const o = data as Record<string, unknown>;
  if ("data" in o && o.data !== undefined && typeof o.data === "object" && !Array.isArray(o.data)) {
    return o.data as Record<string, unknown>;
  }
  return o;
}

export function parseZernioInboxConversationsResponse(data: unknown): {
  conversations: ZernioInboxConversation[];
  nextCursor: string | null;
  hasMore: boolean;
} {
  const root = unwrapProxyData(data);
  const rawList = root?.data;
  const list = Array.isArray(rawList) ? rawList : [];
  const conversations: ZernioInboxConversation[] = list
    .filter((x): x is Record<string, unknown> => x !== null && typeof x === "object")
    .map((row) => {
      const rawId = row.id ?? row._id;
      const id =
        typeof rawId === "string"
          ? rawId
          : typeof rawId === "number" && Number.isFinite(rawId)
            ? String(rawId)
            : "";
      if (!id) return null;
      return {
        id,
        platform: typeof row.platform === "string" ? row.platform : undefined,
        accountId:
          typeof row.accountId === "string"
            ? row.accountId
            : typeof row.accountId === "number" && Number.isFinite(row.accountId)
              ? String(row.accountId)
              : undefined,
        participantName:
          typeof row.participantName === "string" ? row.participantName : undefined,
        participantPicture:
          typeof row.participantPicture === "string" ? row.participantPicture : null,
        lastMessage: typeof row.lastMessage === "string" ? row.lastMessage : undefined,
        updatedTime: typeof row.updatedTime === "string" ? row.updatedTime : undefined,
        unreadCount: typeof row.unreadCount === "number" ? row.unreadCount : undefined,
        status: typeof row.status === "string" ? row.status : undefined,
      };
    })
    .filter((x): x is ZernioInboxConversation => x !== null);

  const pagination = root?.pagination;
  let nextCursor: string | null = null;
  let hasMore = false;
  if (pagination && typeof pagination === "object" && !Array.isArray(pagination)) {
    const p = pagination as Record<string, unknown>;
    if (typeof p.nextCursor === "string") nextCursor = p.nextCursor;
    if (typeof p.hasMore === "boolean") hasMore = p.hasMore;
  }

  return { conversations, nextCursor, hasMore };
}

export function parseZernioInboxMessagesResponse(data: unknown): ZernioInboxMessage[] {
  const root = unwrapProxyData(data);
  const raw = root?.messages;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => x !== null && typeof x === "object")
    .map((row) => ({
      id: typeof row.id === "string" ? row.id : undefined,
      conversationId: typeof row.conversationId === "string" ? row.conversationId : undefined,
      message: typeof row.message === "string" ? row.message : undefined,
      senderName: typeof row.senderName === "string" ? row.senderName : undefined,
      direction: typeof row.direction === "string" ? row.direction : undefined,
      createdAt: typeof row.createdAt === "string" ? row.createdAt : undefined,
    }));
}
