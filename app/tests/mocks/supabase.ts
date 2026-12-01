import { vi } from "vitest";

export const feedbackInsertCalls: unknown[] = [];

const createChain = (table: string) => {
  const chain: Record<string, unknown> = {
    select: vi.fn(() => chain),
    insert: vi.fn((data?: unknown) => {
      if (table === "feedback" && data) feedbackInsertCalls.push(data);
      return chain;
    }),
    update: vi.fn(() => chain),
    delete: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    gte: vi.fn(() => chain),
    lte: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    single: vi.fn(() => Promise.resolve({ data: null, error: null })),
    maybeSingle: vi.fn(() => Promise.resolve({ data: null, error: null })),
    then: vi.fn((cb: (r: { data: unknown; error: null }) => unknown) =>
      Promise.resolve(cb({ data: [], error: null }))
    ),
  };
  return chain;
};

export const supabase = {
  from: vi.fn((table: string) => createChain(table)),
  channel: vi.fn(() => ({
    on: vi.fn(() => ({ subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) })),
  })),
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { session: null },
      error: null,
    }),
    onAuthStateChange: vi.fn(() => ({
      data: { subscription: { unsubscribe: vi.fn() } },
    })),
    signInWithPassword: vi.fn().mockResolvedValue({
      data: { user: { id: "test-user", email: "test@test.com" }, session: {} },
      error: null,
    }),
    signUp: vi.fn().mockResolvedValue({
      data: { user: { id: "test-user", email: "test@test.com" }, session: {} },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  },
};
