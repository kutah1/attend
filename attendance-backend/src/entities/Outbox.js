const { EntitySchema } = require('typeorm');

const Outbox = new EntitySchema({
    name: 'Outbox',
    tableName: 'outbox',
    columns: {
        id: {
            type: 'integer',
            primary: true,
            generated: 'increment',
        },
        type: {
            type: 'varchar',
            enum: ['student', 'attendance', 'class', 'key'],
            nullable: false,
        },
        operation: {
            type: 'varchar',
            enum: ['insert', 'update', 'delete'],
            nullable: false,
        },
        payload: {
            type: 'text',
            nullable: false,
        },
        status: {
            type: 'varchar',
            enum: ['pending', 'processing', 'synced', 'failed', 'dead'],
            default: 'pending',
        },
        attempts: {
            type: 'integer',
            default: 0,
        },
        last_error: {
            type: 'text',
            nullable: true,
        },
        last_attempt_at: {
            type: 'datetime',
            nullable: true,
        },
        synced_at: {
            type: 'datetime',
            nullable: true,
        },
        created_at: {
            type: 'datetime',
            createDate: true,
        },
    },
    indices: [
        { columns: ['status', 'type'] },
    ],
});

module.exports = Outbox;
