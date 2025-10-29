import dotenv from 'dotenv';
dotenv.config();

export default {
  development: {
    client: 'sqlite3',
    connection: {
      filename: process.env.DATABASE_URL || './dev.sqlite3'
    },
    useNullAsDefault: true,
    migrations: {
      directory: './migrations'
    },
    seeds: {
      directory: './seeds'
    }
  },

  production: {
    client: 'sqlite3',
    connection: {
      filename: process.env.DATABASE_URL || './prod.sqlite3'
    },
    useNullAsDefault: true,
    migrations: {
      directory: './migrations'
    }
  }
};
