const SUPPORTED_LANGUAGES = (process.env.SUPPORTED_LANGUAGES || 'en,ar,am,ti,om,so,fr').split(',');

const RTL_LANGUAGES = ['ar'];

const SCRIPT_TYPES = {
  en: 'latin',
  ar: 'arabic',
  am: 'ethiopic',
  ti: 'ethiopic',
  om: 'latin',
  so: 'latin',
  fr: 'latin'
};

function getTranslation(translationsObj, lang) {
  if (!translationsObj) return null;
  return translationsObj[lang] || translationsObj['en'] || null;
}

function isRTL(lang) {
  return RTL_LANGUAGES.includes(lang);
}

function getScriptType(lang) {
  return SCRIPT_TYPES[lang] || 'latin';
}

function isSupported(lang) {
  return SUPPORTED_LANGUAGES.includes(lang);
}

module.exports = { getTranslation, isRTL, getScriptType, isSupported, SUPPORTED_LANGUAGES };
