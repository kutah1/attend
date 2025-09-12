const path = require('path');

module.exports = {
    type: "sqlite",
    database: process.env.DB_PATH || path.join(__dirname, '../data/local.db'),
    synchronize: false, // Never true in production
    migrationsRun: true, // Run migrations automatically
    entities: [
        path.join(__dirname, './entities/*.js')
    ],
    migrations: [
        path.join(__dirname, './migrations/*.js')
    ],
    cli: {
        entitiesDir: path.join(__dirname, './entities'),
        migrationsDir: path.join(__dirname, './migrations')
    },
    logging: process.env.NODE_ENV === 'development'
};