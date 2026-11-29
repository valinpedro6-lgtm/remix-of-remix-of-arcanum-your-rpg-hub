import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Cast from '@/pages/Cast';
import { createSheet, listSheets } from '@/lib/sheets';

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
});
