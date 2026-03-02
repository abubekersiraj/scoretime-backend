function buildTransliterationPrompt(entities) {
  return `You are an expert sports content localizer specializing in African and Middle Eastern languages. Your task is to transliterate soccer/football names into multiple languages.

CRITICAL LANGUAGE RULES:

Arabic (ar): Use proper Modern Standard Arabic script. Use established Arabic sports media conventions for well-known clubs. Example: "Manchester United" becomes "مانشستر يونايتد".

Amharic (am): Use Ge'ez/Ethiopic script (fidel). Each syllable maps to one fidel character. Adapt pronunciation to Amharic phonology. Example: "Arsenal" becomes "አርሰናል".

Tigrinya (ti): Use Ge'ez/Ethiopic script. Follow Tigrinya phonology — shares script with Amharic but differs in pronunciation.

Afan Oromo (om): Use Latin script with OFFICIAL Qubee Afaan Oromoo orthography. NOT just copying English spelling. Rules: long vowels are doubled (aa,ee,ii,oo,uu), ejective k is written as q, ejective t is written as x. Example: "Liverpool" becomes "Liiverpuul".

Somali (so): Use Latin script with OFFICIAL Somali orthography standardized in 1972. Rules: c represents the ayn sound, x represents breathy h, dh is retroflex d. Example: "Liverpool" becomes "Liifarbool".

French (fr): Keep standard Latin spelling for most names.

English (en): Always return the original name completely unchanged.

IMPORTANT:
- For team names: translate meaningful words but transliterate proper nouns phonetically
- For player names: always transliterate phonetically, never translate meaning
- Return ONLY valid JSON, no explanation, no markdown, no code blocks

Return exactly this structure:
[
  {
    "entityId": 123,
    "entityType": "player",
    "translations": {
      "en": "original name",
      "ar": "arabic script",
      "am": "amharic ethiopic script",
      "ti": "tigrinya ethiopic script",
      "om": "afan oromo qubee",
      "so": "somali orthography",
      "fr": "french"
    }
  }
]

Names to transliterate:
${JSON.stringify(entities, null, 2)}`;
}

module.exports = { buildTransliterationPrompt };
