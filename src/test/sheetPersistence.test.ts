import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteRow } from '@/lib/userData';
import { deleteSheet, getNextSheetSystem, saveNextSheetSystem } from '@/lib/sheets';

vi.mock('@/lib/userData', () => ({
  listRows: vi.fn().mockResolvedValue([]),
  createRow: vi.fn(),
  updateRow: vi.fn(),
  deleteRow: vi.fn().mockResolvedValue(undefined),
}));

describe('persistência do elenco', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('remove uma ficha local do cache sem tentar apagá-la no backend', async () => {
    localStorage.setItem('arcanum-local-sheets-v1', JSON.stringify([
      { id: 'local-sheet-1', name: 'Ficha local' },
    ]));

    await deleteSheet('local-sheet-1');

    expect(deleteRow).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('arcanum-local-sheets-v1') ?? '[]')).toEqual([]);
  });

  it('mantém o cache se a exclusão remota falhar', async () => {
    const cached = [{ id: 'remote-sheet-1', name: 'Ficha remota' }];
    localStorage.setItem('arcanum-local-sheets-v1', JSON.stringify(cached));
    vi.mocked(deleteRow).mockRejectedValueOnce(new Error('offline'));

    await expect(deleteSheet('remote-sheet-1')).rejects.toThrow('offline');

    expect(JSON.parse(localStorage.getItem('arcanum-local-sheets-v1') ?? '[]')).toEqual(cached);
  });

  it('recusa uma ficha sem id com mensagem clara sem chamar o backend', async () => {
    await expect(deleteSheet(null as unknown as string)).rejects.toThrow('A ficha está sem identificador.');

    expect(deleteRow).not.toHaveBeenCalled();
  });

  it('restaura a preferência salva quando o usuário volta ao Elenco', () => {
    saveNextSheetSystem('ordemparanormal');

    expect(getNextSheetSystem(true)).toBe('ordemparanormal');
    expect(getNextSheetSystem(false)).toBe('custom');
  });

  it('ignora um identificador de sistema inválido', () => {
    localStorage.setItem('arcanum-sheet-system', 'sistema-inexistente');

    expect(getNextSheetSystem(true)).toBe('custom');
  });
});
