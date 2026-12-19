import { create } from 'zustand';

export type WebsiteColor = 'purple' | 'charcoal' | 'orange' | 'red';
export type WebsiteFont = 'geist' | 'figtree' | 'dm-sans' | 'urbanist';
export type WebsiteSettings = { color: WebsiteColor; font: WebsiteFont };

interface WebsiteThemeState extends WebsiteSettings {
  setColor: (color: WebsiteColor) => void;
  setFont: (font: WebsiteFont) => void;
  setSettings: (settings: WebsiteSettings | null) => void;
}

export const useWebsiteTheme = create<WebsiteThemeState>((set) => ({
  color: 'purple',
  font: 'geist',
  setColor: (color) => set({ color }),
  setFont: (font) => set({ font }),
  setSettings: (settings) =>
    set(settings ?? { color: 'purple', font: 'geist' }),
}));
