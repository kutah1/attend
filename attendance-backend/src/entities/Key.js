const { EntitySchema } = require('typeorm');

const Key = new EntitySchema({
    name: 'Key',
    tableName: 'keys',
    columns: {
        key_id: {
            type: 'uuid',
            primary: true,
            generated: 'uuid',
        },
        school_id: {
            type: 'uuid',
            nullable: false,
        },
        hash_digest: {
            type: 'varchar',
            nullable: false,
        },
        issued_at: {
            type: 'datetime',
            createDate: true,
        },
        expires_at: {
            type: 'datetime',
            nullable: true,
        },
    },
    relations: {
        school: {
            type: 'many-to-one',
            target: 'School',
            joinColumn: { name: 'school_id' },
            onDelete: 'CASCADE',
        },
    },
});

module.exports = Key;
