const { createApp } = require('./app');
const port = process.env.PORT || 5000;
createApp(process.env.DB_FILE || 'sharehood.db').listen(port, () => console.log(`ShareHood running on http://localhost:${port}`));
