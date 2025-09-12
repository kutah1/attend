const { EntitySchema } = require('typeorm');

const Version = new EntitySchema({
    name: 'Version',
    tableName: 'versions',
    columns: {
        id: {
            type: 'integer',
            primary: true,
            generated: 'increment',
        },
        entity_type: {
            type: 'varchar',
            nullable: false,
        },
        entity_id: {
            type: 'varchar',
            nullable: false,
        },
        version_hash: {
            type: 'varchar',
            nullable: false,
        },
        data: {
            type: 'text',
            nullable: false,
        },
        created_at: {
            type: 'datetime',
            createDate: true,
        },
    },
    indices: [
        { columns: ['entity_type', 'entity_id', 'created_at'] },
    ],
});

module.exports = Version;
