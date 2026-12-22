export type ThemeStyle =
  | 'minimalism'
  | 'neobrutalism'
  | 'glassmorphism'
  | 'paper'
  | 'neumorphism'
  | 'cyberpunk';
export type ThemeMode = 'light' | 'dark';

export const SUPPORTED_STYLES: ThemeStyle[] = [
  'minimalism',
  'neobrutalism',
  'glassmorphism',
  'paper',
  'neumorphism',
  'cyberpunk',
];
export const SUPPORTED_MODES: ThemeMode[] = ['light', 'dark'];

export function applyTheme(style: string, mode: string): void {
  const targetStyle = style.toLowerCase() as ThemeStyle;
  const targetMode = mode.toLowerCase() as ThemeMode;

  const resolvedStyle = SUPPORTED_STYLES.includes(targetStyle) ? targetStyle : 'minimalism';
  const resolvedMode = SUPPORTED_MODES.includes(targetMode) ? targetMode : 'light';

  document.body.classList.remove(
    ...Array.from(document.body.classList).filter((cls) => cls.startsWith('theme-'))
  );
  document.body.classList.add(`theme-${resolvedStyle}`);
  document.body.setAttribute('data-theme-mode', resolvedMode);
}
