import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Cast from '@/pages/Cast';
import { createSheet, listSheets, type Sheet } from '@/lib/sheets';

vi.mock('@/lib/sheets', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/sheets')>();
  return {
    ...actual,
    createSheet: vi.fn(),
    listSheets: vi.fn().mockResolvedValue([]),
    listSheetTemplates: vi.fn(() => []),
  };
});

describe('montagem do Elenco', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listSheets).mockResolvedValue([]);
  });

  it('carrega a lista sem abrir ou criar uma ficha', async () => {
    render(<MemoryRouter initialEntries={['/elenco']}><Cast /></MemoryRouter>);

    expect(await screen.findByText('Nenhuma ficha ainda. Crie a primeira!')).toBeInTheDocument();
    await waitFor(() => expect(listSheets).toHaveBeenCalledTimes(1));
    expect(createSheet).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Criar novo jogador' })).toBeInTheDocument();
  });

  it('não abre automaticamente uma ficha legada que veio sem id', async () => {
    const legacySheet = {
      id: null, kind: 'player', style: { system: 'custom' }, name: 'Ficha sem ID', subtitle: '',
      origin: '', image_url: '', accent: 'red', attributes: [], skills: [], resources: [], abilities: [],
      level: 1, xp: 0, xp_goal: 100, notes: '', in_list: false, share_id: null,
      created_at: '2026-11-29T00:00:00.000Z', updated_at: '2026-11-29T00:00:00.000Z',
    } as unknown as Sheet;
    vi.mocked(listSheets).mockResolvedValue([legacySheet]);

    render(<MemoryRouter initialEntries={['/elenco']}><Cast /></MemoryRouter>);

    expect(await screen.findByText('Ficha sem ID')).toBeInTheDocument();
    expect(screen.queryByText('Voltar')).not.toBeInTheDocument();
    expect(createSheet).not.toHaveBeenCalled();
  });
});
