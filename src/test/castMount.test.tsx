import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const createdSheet = (): Sheet => ({
  id: 'created-sheet', kind: 'player', style: { system: 'custom' }, name: 'Novo Personagem',
  subtitle: '', origin: '', image_url: '', accent: 'red',
  attributes: [{ id: 'attribute-1', label: 'Atributo', short: 'AT', value: 1 }],
  skills: [], resources: [], abilities: [], level: 1, xp: 0, xp_goal: 100,
  initiative: 0, notes: '', in_list: false, share_id: 'share-1',
  created_at: '2026-11-29T00:00:00.000Z', updated_at: '2026-11-29T00:00:00.000Z',
});

afterEach(() => vi.useRealTimers());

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

  it('mantém a ficha aberta quando a leitura inicial atrasada não a inclui', async () => {
    let resolveInitial: (rows: Sheet[]) => void = () => {};
    vi.mocked(listSheets).mockReturnValueOnce(new Promise(resolve => { resolveInitial = resolve; }));
    vi.mocked(createSheet).mockResolvedValue(createdSheet());

    render(<MemoryRouter initialEntries={['/elenco']}><Cast /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Criar novo jogador' }));

    expect(await screen.findByRole('button', { name: 'Voltar' })).toBeInTheDocument();
    await act(async () => { resolveInitial([]); });

    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Novo Personagem')).toBeInTheDocument();
  });

  it('mantém a ficha aberta quando o polling retorna uma lista sem ela', async () => {
    vi.useFakeTimers();
    vi.mocked(createSheet).mockResolvedValue(createdSheet());

    render(<MemoryRouter initialEntries={['/elenco']}><Cast /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    fireEvent.click(screen.getByRole('button', { name: 'Criar novo jogador' }));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();

    vi.mocked(listSheets).mockResolvedValue([]);
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });

    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Novo Personagem')).toBeInTheDocument();
  });
});
