export const fontFamily = {
  serifRegular: 'Lora_400Regular',
  serifMedium: 'Lora_500Medium',
  serifSemiBold: 'Lora_600SemiBold',
  serifBold: 'Lora_700Bold',
  serifItalic: 'Lora_400Regular_Italic',
  sansLight: 'Raleway_300Light',
  sansRegular: 'Raleway_400Regular',
  sansMedium: 'Raleway_500Medium',
  sansSemiBold: 'Raleway_600SemiBold',
  sansBold: 'Raleway_700Bold',
};

export type FontFamilyPreference = 'default' | 'roboto' | 'arial' | 'century-gothic';

// Every selectable family fills the same semantic weight slots the theme already
// exposes, so switching it re-applies to all existing serif/sans text app-wide.
// "Arial" and "Century Gothic" are metrically/style-compatible open alternatives
// (Arimo and Poppins) since the originals are proprietary system fonts.
export const fontFamilies: Record<FontFamilyPreference, typeof fontFamily> = {
  default: fontFamily,
  roboto: {
    serifRegular: 'Roboto_400Regular',
    serifMedium: 'Roboto_500Medium',
    serifSemiBold: 'Roboto_600SemiBold',
    serifBold: 'Roboto_700Bold',
    serifItalic: 'Roboto_400Regular_Italic',
    sansLight: 'Roboto_400Regular',
    sansRegular: 'Roboto_400Regular',
    sansMedium: 'Roboto_500Medium',
    sansSemiBold: 'Roboto_600SemiBold',
    sansBold: 'Roboto_700Bold',
  },
  arial: {
    serifRegular: 'Arimo_400Regular',
    serifMedium: 'Arimo_500Medium',
    serifSemiBold: 'Arimo_600SemiBold',
    serifBold: 'Arimo_700Bold',
    serifItalic: 'Arimo_400Regular_Italic',
    sansLight: 'Arimo_400Regular',
    sansRegular: 'Arimo_400Regular',
    sansMedium: 'Arimo_500Medium',
    sansSemiBold: 'Arimo_600SemiBold',
    sansBold: 'Arimo_700Bold',
  },
  'century-gothic': {
    serifRegular: 'Poppins_400Regular',
    serifMedium: 'Poppins_500Medium',
    serifSemiBold: 'Poppins_600SemiBold',
    serifBold: 'Poppins_700Bold',
    serifItalic: 'Poppins_400Regular_Italic',
    sansLight: 'Poppins_400Regular',
    sansRegular: 'Poppins_400Regular',
    sansMedium: 'Poppins_500Medium',
    sansSemiBold: 'Poppins_600SemiBold',
    sansBold: 'Poppins_700Bold',
  },
};

export const FONT_FAMILY_OPTIONS: { value: FontFamilyPreference; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'roboto', label: 'Roboto' },
  { value: 'arial', label: 'Arial' },
  { value: 'century-gothic', label: 'Century Gothic' },
];

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  md: 18,
  lg: 20,
  xl: 24,
  xxl: 30,
  display: 36,
};

export const lineHeight = {
  xs: 16,
  sm: 20,
  base: 24,
  md: 26,
  lg: 28,
  xl: 32,
  xxl: 38,
  display: 44,
};
