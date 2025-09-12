const { EntitySchema } = require('typeorm');

const Class = new EntitySchema({
    name: 'Class',
    tableName: 'classes',
    columns: {
        class_token: {
            type: 'varchar',
            primary: true,
        },
        class_name: {
            type: 'varchar',
            nullable: false,
        },
        school_id: {
            type: 'uuid',
            nullable: false,
        },
        created_at: {
            type: 'datetime',
            createDate: true,
        },
    },
    relations: {
        school: {
            type: 'many-to-one',
            target: 'School',
            joinColumn: { name: 'school_id' },
        },
    },
    indices: [
        { columns: ['school_id', 'class_name'], unique: true },
    ],
});

module.exports = Class;
