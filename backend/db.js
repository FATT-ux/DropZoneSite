const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'DropZone',
    password: 'Ab9130556672', 
    port: 5432,
});

module.exports = pool;