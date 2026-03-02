require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const { startScheduler, runStartupSync } = require('./services/scheduler/index');
const detectLanguage = require('./middleware/language');
const errorHandler   = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(detectLanguage);

app.use('/api/fixtures',  require('./routes/fixtures'));
app.use('/api/standings', require('./routes/standings'));
app.use('/api/teams',     require('./routes/teams'));
app.use('/api/players',   require('./routes/players'));
app.use('/api/leagues',   require('./routes/leagues'));
app.use('/api/search',    require('./routes/search'));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Not found: ${req.method} ${req.path}` });
});

app.use(errorHandler);

app.listen(PORT, async () => {
  logger.info(`⚽ Server running on port ${PORT}`);
  startScheduler();
  try {
    await runStartupSync();
  } catch (err) {
    logger.error('Startup sync failed', err.message);
  }
});

module.exports = app;
