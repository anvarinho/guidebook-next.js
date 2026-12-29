const groups = require('./preloadFonts.json');
module.exports = function preloadFonts(lang) {
  if (groups.latin.includes(lang)) return groups.latinFonts;
  if (groups.cyrillic.includes(lang)) return groups.cyrillicFonts;
  if (groups.extended.includes(lang)) return [...groups.cyrillicFonts, ...groups.extendedFonts];
  return [];
};
