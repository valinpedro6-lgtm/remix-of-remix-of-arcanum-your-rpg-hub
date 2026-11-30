import { SHEET_SYSTEMS, systemTemplate } from './sheetSystems';
import { listRows, createRow, updateRow, deleteRow } from '@/lib/userData';
import { invokeResilient } from '@/lib/network';

export interface SheetAttribute {
  id: string;
  label: string;   // AGILIDADE
  short: string;   // AGI
  value: number;
  die?: string;    // d4, d6, d8... para sistemas baseados em dados
  modifier?: number;
  notes?: string;
}

export interface SheetSkill {
  id: string;
  name: string;
  value: number;
  trained?: boolean;
  attribute?: string;       // sigla do atributo ligado
  degree?: string;          // grau/rating próprio do sistema
  proficiency?: string;     // untrained, trained, expert etc.
  die?: string;             // dado da perícia, quando aplicável
  category?: string;
  specialization?: string;
  modifiers?: number;
  notes?: string;
}

export interface SheetResource {
  id: string;
  label: string;   // Vida
  short: string;   // PV
  current: number;
  max: number;
  tone: 'life' | 'sanity' | 'effort' | 'neutral';
}

export interface SheetAbility {
  id: string;
  name: string;
  cost: string;    // "3 PD"
  description: string;
  type?: 'passive' | 'damage' | 'heal' | 'utility';
  formula?: string;
  target?: 'single' | 'multiple' | 'area';
}

export interface SheetRoll {
  expr: string;
  total: number;
  by: string;
  at: number;
  detail?: string;
}

export type SheetKind = 'player' | 'story' | 'monster';

export interface SheetStyle {
  color?: string;       // HSL triplo, ex "0 78% 55%"
  font?: 'display' | 'serif' | 'sans' | 'mono';
  layout?: 'right' | 'left' | 'full';
  overlay?: number;     // 0-100 escurecimento
  uppercase?: boolean;
  inventory?: InventoryItem[];
  system?: string;      // id em SHEET_SYSTEMS
  rulesetVersion?: string;
  edition?: string;
  houseRules?: string;
  blockOrder?: string[]; // ordem visual dos blocos da ficha
}

export interface InventoryItem { id: string; name: string; qty: number; weight?: number; note?: string; }

export const STYLE_COLORS: { label: string; hsl: string }[] = [
  { label: 'Sangue', hsl: '0 78% 55%' }, { label: 'Ouro', hsl: '43 90% 55%' },
  { label: 'Brasa', hsl: '24 92% 55%' }, { label: 'Esmeralda', hsl: '150 65% 45%' },
  { label: 'Gelo', hsl: '190 90% 55%' }, { label: 'Arcano', hsl: '217 90% 60%' },
  { label: 'Sombra', hsl: '280 70% 62%' }, { label: 'Feitiço', hsl: '330 80% 62%' },
  { label: 'Osso', hsl: '40 25% 90%' },
];

export interface Sheet {
  id: string;
  kind: SheetKind;
  style: SheetStyle;
  name: string;
  subtitle: string;
  origin: string;
  age?: string;
  occupation?: string;
  profile?: string;
  background?: string;
  image_url: string;
  accent: string;
  attributes: SheetAttribute[];
  skills: SheetSkill[];
  resources: SheetResource[];
  abilities: SheetAbility[];
  level: number;
  xp: number;
  xp_goal: number;
  initiative?: number;
  notes: string;
  in_list: boolean;
  share_id: string;
  created_at: string;
  updated_at: string;
  last_roll?: SheetRoll | null;
}

export interface SheetTemplate {
  id: string;
  name: string;
  system?: string;
  kind: SheetKind;
  source: Partial<Sheet>;
  createdAt: number;
}

const TEMPLATE_KEY = 'arcanum-sheet-templates-v1';
const LOCAL_SHEETS_KEY = 'arcanum-local-sheets-v1';
const NEXT_SHEET_SYSTEM_KEY = 'arcanum-sheet-system';

export const getNextSheetSystem = (proUnlocked: boolean): string => {
  try {
    const saved = localStorage.getItem(NEXT_SHEET_SYSTEM_KEY);
    const isKnownSystem = SHEET_SYSTEMS.some(system => system.id === saved);
    if (saved && isKnownSystem && (proUnlocked || saved === 'custom')) return saved;
  } catch { /* armazenamento indisponível: use o sistema grátis */ }
  return 'custom';
};

export const saveNextSheetSystem = (system: string) => {
  if (!SHEET_SYSTEMS.some(item => item.id === system)) return;
  try { localStorage.setItem(NEXT_SHEET_SYSTEM_KEY, system); } catch { /* preferência não essencial */ }
};

const readLocalSheets = (): Sheet[] => {
  try {
    const raw = localStorage.getItem(LOCAL_SHEETS_KEY);
    if (!raw) return [];
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.map(row => parse(row as Record<string, unknown>)) : [];
  } catch {
    return [];
  }
};

const writeLocalSheets = (sheets: Sheet[]) => {
  localStorage.setItem(LOCAL_SHEETS_KEY, JSON.stringify(sheets));
};

const createLocalSheet = (kind: SheetKind, system?: string): Sheet => {
  const now = new Date().toISOString();
  const id = `local-${uid()}`;
  return parse({
    ...emptySheet(kind, system),
    id,
    share_id: `local-${uid()}${uid()}`,
    created_at: now,
    updated_at: now,
  });
};

export const listSheetTemplates = (): SheetTemplate[] => {
  try { return JSON.parse(localStorage.getItem(TEMPLATE_KEY) ?? '[]') as SheetTemplate[]; } catch { return []; }
};

export const saveSheetTemplate = (sheet: Sheet, name: string): SheetTemplate => {
  const template: SheetTemplate = {
    id: uid(), name: name.trim() || `${sheet.name || 'Ficha'} — modelo`, system: sheet.style?.system, kind: sheet.kind,
    source: JSON.parse(JSON.stringify({ ...sheet, id: undefined, share_id: undefined, created_at: undefined, updated_at: undefined, last_roll: null, in_list: false, name: '' })),
    createdAt: Date.now(),
  };
  localStorage.setItem(TEMPLATE_KEY, JSON.stringify([template, ...listSheetTemplates()]));
  return template;
};

export const deleteSheetTemplate = (id: string) => {
  localStorage.setItem(TEMPLATE_KEY, JSON.stringify(listSheetTemplates().filter(template => template.id !== id)));
};

export const uid = () => Math.random().toString(36).slice(2, 10);

/** Atributos padrão de Ordem Paranormal */
export const DEFAULT_ATTRIBUTES = (): SheetAttribute[] => [
  { id: uid(), label: 'Agilidade', short: 'AGI', value: 1 },
  { id: uid(), label: 'Força', short: 'FOR', value: 1 },
  { id: uid(), label: 'Intelecto', short: 'INT', value: 1 },
  { id: uid(), label: 'Presença', short: 'PRE', value: 1 },
  { id: uid(), label: 'Vigor', short: 'VIG', value: 1 },
];

export const DEFAULT_RESOURCES = (): SheetResource[] => [
  { id: uid(), label: 'Vida', short: 'PV', current: 12, max: 12, tone: 'life' },
  { id: uid(), label: 'Sanidade', short: 'SAN', current: 12, max: 12, tone: 'sanity' },
  { id: uid(), label: 'Esforço', short: 'PE', current: 2, max: 2, tone: 'effort' },
];

/** Perícias de Ordem Paranormal */
export const OP_SKILLS = [
  'Acrobacia', 'Adestramento', 'Artes', 'Atletismo', 'Atualidades', 'Ciências',
  'Crime', 'Diplomacia', 'Enganação', 'Fortitude', 'Furtividade', 'Iniciativa',
  'Intimidação', 'Intuição', 'Investigação', 'Luta', 'Medicina', 'Ocultismo',
  'Percepção', 'Pilotagem', 'Pontaria', 'Profissão', 'Reflexos', 'Religião',
  'Sobrevivência', 'Tática', 'Tecnologia', 'Vontade',
];

export const DEFAULT_SKILLS = (): SheetSkill[] =>
  OP_SKILLS.map(name => ({ id: uid(), name, value: 0, trained: false }));

export const emptySheet = (kind: SheetKind, system = 'ordemparanormal'): Omit<Sheet, 'id' | 'share_id' | 'created_at' | 'updated_at'> => {
  const t = systemTemplate(system);
  return {
  kind,
  style: { system },
  name: kind === 'monster' ? 'Nova Criatura' : 'Novo Personagem',
  subtitle: '',
  origin: '',
  age: '',
  occupation: '',
  profile: '',
  background: '',
  image_url: '',
  accent: 'red',
  attributes: t.attributes,
  skills: kind === 'monster' ? [] : t.skills,
  resources: t.resources,
  abilities: [],
    level: 1,
    xp: 0,
    xp_goal: 100,
    initiative: 0,
    notes: '',
    in_list: false,
    last_roll: null,
  };
};

const parse = (row: Record<string, unknown>): Sheet => {
  const source = row as Partial<Sheet>;
  return {
    ...source,
    attributes: (source.attributes ?? []) as SheetAttribute[],
    skills: (source.skills ?? []) as SheetSkill[],
    resources: (source.resources ?? []) as SheetResource[],
    abilities: (source.abilities ?? []) as SheetAbility[],
    level: Number(source.level ?? 1),
    xp: Number(source.xp ?? 0),
    xp_goal: Number(source.xp_goal ?? 100),
    initiative: Number(source.initiative ?? 0),
    style: (source.style ?? {}) as SheetStyle,
  } as Sheet;
};

export async function listSheets(): Promise<Sheet[]> {
  try {
    const remote = (await listRows<Record<string, unknown>>('sheets')).map(parse);
    const local = readLocalSheets();
    const remoteIds = new Set(remote.map(sheet => sheet.id));
    const remoteById = new Map(remote.map(sheet => [sheet.id, sheet]));
    const preserved = local.filter(sheet => {
      if (sheet.id.startsWith('local-')) return true;
      const remoteSheet = remoteById.get(sheet.id);
      return Boolean(remoteSheet && sheet.updated_at > remoteSheet.updated_at);
    });
    const merged = [...remote.filter(sheet => !preserved.some(localSheet => localSheet.id === sheet.id)), ...preserved];
    // Keep local-only and newer device edits instead of replacing them with the remote snapshot.
    writeLocalSheets(merged.filter(sheet => remoteIds.has(sheet.id) || sheet.id.startsWith('local-')));
    return merged;
  } catch {
    return readLocalSheets();
  }
}

export async function getSheetByShareId(shareId: string): Promise<Sheet | null> {
  const { data, error } = await invokeResilient<{ sheet?: Record<string, unknown> }>('user-data', { action: 'shared', shareId });
  if (error) throw error;
  const response = data as { sheet?: Record<string, unknown> } | null;
  return response?.sheet ? parse(response.sheet) : null;
}

/** Jogador salva a própria ficha pelo link compartilhado. */
export async function updateSharedSheet(shareId: string, patch: Partial<Sheet>): Promise<void> {
  const { error } = await invokeResilient('user-data', { action: 'shared-update', shareId, values: patch });
  if (error) throw error;
}

export async function createSheet(kind: SheetKind, system?: string): Promise<Sheet> {
  try {
    return parse(await createRow<Record<string, unknown>>('sheets', emptySheet(kind, system)));
  } catch (remoteError) {
    try {
      const local = createLocalSheet(kind, system);
      writeLocalSheets([...readLocalSheets(), local]);
      return local;
    } catch {
      throw remoteError;
    }
  }
}

export async function updateSheet(id: string, patch: Partial<Sheet>): Promise<void> {
  try {
    await updateRow('sheets', id, { ...patch });
  } catch (remoteError) {
    try {
      const local = readLocalSheets();
      const index = local.findIndex(sheet => sheet.id === id);
      if (index < 0) throw remoteError;
      local[index] = { ...local[index], ...patch, updated_at: new Date().toISOString() };
      writeLocalSheets(local);
    } catch {
      throw remoteError;
    }
  }
}

export async function deleteSheet(id: string): Promise<void> {
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('A ficha está sem identificador. Atualize o Elenco e tente novamente.');
  }

  const local = readLocalSheets();

  // Fichas locais não existem no backend: apagá-las lá retornaria sucesso sem
  // remover o cache, e o próximo listSheets() as recolocaria na lista.
  if (id.startsWith('local-')) {
    writeLocalSheets(local.filter(sheet => sheet.id !== id));
    return;
  }

  // Para fichas remotas, só confirmar a exclusão depois da resposta do servidor.
  // Em caso de falha, manter o cache para que o usuário possa tentar novamente.
  await deleteRow('sheets', id);
  writeLocalSheets(local.filter(sheet => sheet.id !== id));
}

export const shareUrl = (shareId: string) =>
  `${window.location.origin}${window.location.pathname}#/ficha/${shareId}`;
