import { FORMATS, type GroupKey } from './formats.ts';
import type { Settings } from './types.ts';

interface Base { id: string; label: string; hint?: string }
export type SettingDef = Base &
  (
    | { type: 'range'; min: number; max: number; step: number; default: number; low: string; high: string }
    | { type: 'select'; options: [value: string, label: string][]; default: string }
    | { type: 'toggle'; default: boolean }
  );

const usesLetter = () => typeof navigator !== 'undefined' && /-(US|CA|MX)$/.test(navigator.language);

const quality = (def: number): SettingDef => ({
  id: 'quality', label: 'Quality', type: 'range', min: 10, max: 100, step: 1, default: def, low: 'Smaller file', high: 'Better picture',
});
const paper = (extra: [string, string][] = []): SettingDef => ({
  id: 'paper', label: 'Page size', type: 'select', default: extra[0]?.[0] ?? (usesLetter() ? 'LETTER' : 'A4'),
  options: [...extra, ['A4', 'A4'], ['LETTER', 'US Letter']],
});

export function settingsFor(group: GroupKey, target: string, count: number): SettingDef[] {
  const kind = FORMATS[target].kind;

  if (group === 'image' || (group === 'gif' && ['png', 'jpg'].includes(target))) {
    const size: SettingDef = {
      id: 'size', label: 'Longest side', type: 'select', default: '0',
      options: [['0', 'Same as original'], ['3840', '3840 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['800', '800 px'], ['400', '400 px']],
    };
    if (target === 'ico')
      return [{ id: 'ico', label: 'Icon sizes', type: 'select', default: 'all', options: [['all', '16, 32, 48 and 256 px'], ['32', '32 px only'], ['256', '256 px only']] }];
    if (target === 'pdf') {
      const merge: SettingDef = { id: 'merge', label: 'Put all images in one PDF', type: 'toggle', default: true };
      return [...(count > 1 ? [merge] : []), paper([['fit', 'Match each image']])];
    }
    if (target === 'jpg') return [quality(85), size];
    if (target === 'webp') return [quality(80), size];
    if (target === 'avif') return [quality(60), size];
    return [size];
  }

  if (group === 'pdf' && ['jpg', 'png'].includes(target))
    return [{ id: 'dpi', label: 'Sharpness', type: 'select', default: '150', options: [['96', 'Screen (96 dpi)'], ['150', 'Good (150 dpi)'], ['300', 'Print (300 dpi)']] }];

  if (group === 'gif') return [];

  if (group === 'video' && target === 'gif')
    return [
      { id: 'width', label: 'Width', type: 'select', default: '480', options: [['320', '320 px'], ['480', '480 px'], ['640', '640 px'], ['800', '800 px']] },
      { id: 'fps', label: 'Frames per second', type: 'select', default: '12', options: [['8', '8'], ['12', '12'], ['20', '20']] },
      { id: 'length', label: 'Length', type: 'select', default: '0', options: [['0', 'Whole video'], ['5', 'First 5 seconds'], ['10', 'First 10 seconds'], ['30', 'First 30 seconds']] },
    ];

  if (kind === 'video')
    return [
      {
        id: 'vquality', label: 'Quality', type: 'select', default: 'original',
        options: [['original', 'Same as original'], ['medium', 'Smaller file'], ['low', 'Smallest file']],
      },
      { id: 'height', label: 'Resolution', type: 'select', default: '0', options: [['0', 'Same as original'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ...(target === 'avi' ? [['dvd', 'Old DVD player (720 × 480)'] as [string, string]] : [])] },
      { id: 'mute', label: 'Remove sound', type: 'toggle', default: false },
    ];

  if (kind === 'audio' && !['wav', 'flac'].includes(target))
    return [{ id: 'bitrate', label: 'Quality', type: 'select', default: '192', options: [['96', 'Small (96 kbps)'], ['128', 'Normal (128 kbps)'], ['192', 'High (192 kbps)'], ['320', 'Highest (320 kbps)']] }];

  if (group === 'document' && target === 'pdf') return [paper()];
  if (group === 'data' && target === 'pdf')
    return [paper(), { id: 'way', label: 'Direction', type: 'select', default: 'auto', options: [['auto', 'Whatever fits'], ['portrait', 'Upright'], ['landscape', 'Sideways']] }];

  if (target === 'csv')
    return [
      { id: 'sep', label: 'Separator', type: 'select', default: ',', options: [[',', 'Comma'], [';', 'Semicolon']] },
      { id: 'bom', label: 'Show accented letters correctly in Excel', type: 'toggle', default: false },
    ];
  if (target === 'json')
    return [{ id: 'compact', label: 'Compact (no line breaks)', type: 'toggle', default: false }];
  return [];
}

export const withDefaults = (defs: SettingDef[], values: Settings): Settings =>
  Object.fromEntries(defs.map((d) => [d.id, values[d.id] ?? d.default]));
