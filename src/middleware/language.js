const { isSupported } = require('../utils/languageHelper');

function detectLanguage(req, res, next) {
  const requested = (req.headers['accept-language'] || 'en')
    .split(',')[0]
    .split('-')[0]
    .trim()
    .toLowerCase();

  req.lang = isSupported(requested) ? requested : 'en';
  next();
}

module.exports = detectLanguage;
