import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { invokeResilientMock, supabaseInvokeMock } = vi.hoisted(() => ({
  invokeResilientMock: vi.fn(),
  supabaseInvokeMock: vi.fn(),
}));

vi.mock('@/lib/network', () => ({ invokeResilient: invokeResilientMock }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: supabaseInvokeMock } },
}));

import { createRow, listRows } from '@/lib/userData';

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('arcanum-owner-token', 'synthetic-owner-token-for-test');
  vi.clearAllMocks();
  vi.stubEnv('VITE_API_BASE_URL', '');
});

afterEach(() => vi.unstubAllEnvs());

describe('persistência de dados do usuário', () => {
  it('cria e lista fichas pelo mesmo endpoint quando a URL customizada não está definida', async () => {
    const created = { id: 'sheet-1', name: 'Ficha de teste' };
    supabaseInvokeMock.mockResolvedValue({ data: { row: created }, error: null });
    invokeResilientMock.mockImplementation(async (_name, body) => body.action === 'create'
      ? { data: { row: created }, error: null }
      : { data: { rows: [created] }, error: null });

    await expect(createRow('sheets', { name: created.name })).resolves.toEqual(created);
    await expect(listRows('sheets')).resolves.toEqual([created]);

    expect(invokeResilientMock).toHaveBeenNthCalledWith(1, 'user-data', {
      action: 'create', table: 'sheets', values: { name: created.name }, token: 'synthetic-owner-token-for-test',
    }, { attempts: 1 });
    expect(invokeResilientMock).toHaveBeenNthCalledWith(2, 'user-data', {
      action: 'list', table: 'sheets', token: 'synthetic-owner-token-for-test',
    }, { attempts: undefined });
    expect(supabaseInvokeMock).not.toHaveBeenCalled();
  });
});
