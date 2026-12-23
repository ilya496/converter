/** Languages the text recognition can read. Each is one download of 1 to 3 MB, the first time it is used. */
export const LANGUAGES: Record<string, [name: string, code: string]> = {
  eng: ['English', 'en'], deu: ['Deutsch', 'de'], fra: ['Français', 'fr'], spa: ['Español', 'es'], ita: ['Italiano', 'it'], por: ['Português', 'pt'],
  nld: ['Nederlands', 'nl'], pol: ['Polski', 'pl'], ces: ['Čeština', 'cs'], rus: ['Русский', 'ru'], ukr: ['Українська', 'uk'], tur: ['Türkçe', 'tr'],
};
