const { EntitySchema } = require('typeorm');

const AuditLog = new EntitySchema({
    name: 'AuditLog',
    tableName: 'audit_logs',
    columns: {
        id: {
            type: 'integer',
            primary: true,
            generated: 'increment',
        },
        timestamp: {
            type: 'datetime',
            createDate: true,
        },
        level: {
            type: 'varchar',
            enum: ['info', 'warn', 'error'],
            nullable: false,
        },
        event_type: {
            type: 'varchar',
            nullable: false,
        },
        user_id: {
            type: 'varchar',
            nullable: true,
        },
        details: {
            type: 'text',
            nullable: true,
        },
    },
});

module.exports = AuditLog;
