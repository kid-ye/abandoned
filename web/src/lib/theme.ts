// Category colours and basemap palettes (THEME.md §2.1 and §3).

/** Pin / dot colours, in family order. Each reaches 3:1 on white and on #1F1F1F. */
export const FAMILY_COLORS = ['#B06000', '#9334E6', '#C5221F', '#1967D2', '#3C8039', '#12858C', '#5F6368'];
/** Label colours on the dark map (the pin colours are too dark for text there). */
export const FAMILY_COLORS_DARK = ['#FCAD70', '#D7AEFB', '#F28B82', '#8AB4F8', '#81C995', '#78D9EC', '#BDC1C6'];

export type Palette = {
  dark: boolean;
  land: string; urban: string; park: string; water: string; waterLabel: string; parkLabel: string;
  building: string; buildingLine: string;
  minor: string; minorCase: string; major: string; majorCase: string; motorway: string; motorwayCase: string;
  rail: string; border: string; borderState: string;
  label: string; city: string; halo: string;
  /** Overlays */
  surface: string; onSurface: string; route: string; routeAlt: string; danger: string;
  familyLabels: string[];
};

export const PALETTES: Record<'light' | 'dark', Palette> = {
  light: {
    dark: false,
    land: '#F5F5F3', urban: '#EFEEEA', park: '#C3ECB2', water: '#AADAFF', waterLabel: '#4A7FB0', parkLabel: '#3C7A2B',
    building: '#E8E6E1', buildingLine: '#DAD7D0',
    minor: '#FFFFFF', minorCase: '#DADCE0', major: '#FFFFFF', majorCase: '#C6C9CC', motorway: '#FDE293', motorwayCase: '#F2C94C',
    rail: '#BDC1C6', border: '#9AA0A6', borderState: '#BDC1C6',
    label: '#5F6368', city: '#3C4043', halo: '#FFFFFF',
    surface: '#FFFFFF', onSurface: '#1F1F1F', route: '#1A73E8', routeAlt: '#AECBFA', danger: '#D93025',
    familyLabels: FAMILY_COLORS,
  },
  dark: {
    dark: true,
    land: '#1D1D1D', urban: '#242424', park: '#1E3322', water: '#0E2A3B', waterLabel: '#6F9BC4', parkLabel: '#7FB27A',
    building: '#2B2B2B', buildingLine: '#333333',
    minor: '#3C4043', minorCase: '#2A2A2A', major: '#4A4E52', majorCase: '#2A2A2A', motorway: '#5F5A3A', motorwayCase: '#3A3726',
    rail: '#5F6368', border: '#80868B', borderState: '#5F6368',
    label: '#9AA0A6', city: '#E8EAED', halo: '#1D1D1D',
    surface: '#1F1F1F', onSurface: '#E3E3E3', route: '#8AB4F8', routeAlt: '#5F6368', danger: '#F28B82',
    familyLabels: FAMILY_COLORS_DARK,
  },
};

export type ThemeChoice = 'auto' | 'light' | 'dark';
