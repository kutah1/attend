const { EntitySchema } = require('typeorm');

const SyncMetadata = new EntitySchema({
    name: 'SyncMetadata',
    tableName: 'sync_metadata',
    columns: {
        key: {
            type: 'varchar',
            primary: true,
        },
        value: {
            type: 'text',
            nullable: true,
        },
        updated_at: {
            type: 'datetime',
            updateDate: true,
        },
    },
});

module.exports = SyncMetadata;
