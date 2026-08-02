require('dotenv').config();
const mysql = require('mysql2/promise');

// MySQL connection pool pointing to the same `eventsched` database
// used by the original PHP app (it111.sql).
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'eventsched',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // Return DATE/TIME columns as strings (matches PHP PDO behavior)
  dateStrings: true
});

module.exports = pool;

