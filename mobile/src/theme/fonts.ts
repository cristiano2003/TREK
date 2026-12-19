/** The web's own font files, loaded once at launch (`scripts/gen-fonts.py` writes them). */
export const FONT_FILES = {
  'Poppins-400': require('../../assets/fonts/Poppins-400.ttf'),
  'Poppins-500': require('../../assets/fonts/Poppins-500.ttf'),
  'Poppins-600': require('../../assets/fonts/Poppins-600.ttf'),
  'Poppins-700': require('../../assets/fonts/Poppins-700.ttf'),
  'Geist-400': require('../../assets/fonts/Geist-400.ttf'),
  'Geist-500': require('../../assets/fonts/Geist-500.ttf'),
  'Geist-600': require('../../assets/fonts/Geist-600.ttf'),
} as const;
