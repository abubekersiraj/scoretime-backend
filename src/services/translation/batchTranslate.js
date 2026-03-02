require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { query } = require('../../config/database');
const { buildTransliterationPrompt } = require('./prompt');
const chunkArray = require('../../utils/chunkArray');
const logger = require('../../utils/logger');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

const ENTITY_TABLE_MAP = {
  player:  { table: 'players',   idCol: 'id' },
  team:    { table: 'teams',     idCol: 'id' },
  league:  { table: 'leagues',   idCol: 'id' },
  country: { table: 'countries', idCol: 'name' },
  venue:   { table: 'venues',    idCol: 'id' },
  coach:   { table: 'coaches',   idCol: 'id' },
};

async function translateBatch(entities) {
  if (entities.length === 0) return [];

  const prompt = buildTransliterationPrompt(entities);
  const result = await model.generateContent(prompt);
  const responseText = result.response.text().trim();

  const cleanJson = responseText
    .replace(/^```json\n?/, '')
    .replace(/\n?```$/, '')
    .trim();

  return JSON.parse(cleanJson);
}

async function processPendingTranslations() {
  const pending = await query(`
    SELECT entity_type, entity_id, entity_name
    FROM translation_jobs
    WHERE status = 'pending'
    ORDER BY created_at ASC
    LIMIT 100
  `);

  if (pending.rows.length === 0) {
    logger.debug('No pending translation jobs');
    return;
  }

  logger.info(`Processing ${pending.rows.length} pending translation jobs`);

  for (const row of pending.rows) {
    await query(`
      UPDATE translation_jobs
      SET status = 'processing', attempts = attempts + 1, updated_at = NOW()
      WHERE entity_type = $1 AND entity_id = $2
    `, [row.entity_type, row.entity_id]);
  }

  const chunks = chunkArray(pending.rows, 50);

  for (const chunk of chunks) {
    try {
      const entities = chunk.map(row => ({
        entityId:   row.entity_id,
        entityType: row.entity_type,
        name:       row.entity_name
      }));

      const results = await translateBatch(entities);

      for (const result of results) {
        const mapping = ENTITY_TABLE_MAP[result.entityType];
        if (!mapping) continue;

        await query(`
          UPDATE ${mapping.table}
          SET name_translations = $1, updated_at = NOW()
          WHERE ${mapping.idCol} = $2
        `, [JSON.stringify(result.translations), result.entityId]);

        await query(`
          UPDATE translation_jobs
          SET status = 'completed', updated_at = NOW()
          WHERE entity_type = $1 AND entity_id = $2
        `, [result.entityType, result.entityId]);
      }

      logger.info(`Translated batch of ${chunk.length} entities`);

    } catch (err) {
      logger.error('Translation batch failed', err.message);
      for (const row of chunk) {
        await query(`
          UPDATE translation_jobs
          SET status = 'failed', error_message = $1, updated_at = NOW()
          WHERE entity_type = $2 AND entity_id = $3
        `, [err.message, row.entity_type, row.entity_id]);
      }
    }
  }
}

async function queueTranslation(entityType, entityId, entityName) {
  if (!entityId || !entityName) return;
  await query(`
    INSERT INTO translation_jobs (entity_type, entity_id, entity_name, status)
    VALUES ($1, $2, $3, 'pending')
    ON CONFLICT (entity_type, entity_id) DO NOTHING
  `, [entityType, entityId, entityName]);
}

async function queueTranslationBatch(entities) {
  for (const e of entities) {
    await queueTranslation(e.entityType, e.entityId, e.entityName);
  }
}

module.exports = {
  processPendingTranslations,
  queueTranslation,
  queueTranslationBatch
};
