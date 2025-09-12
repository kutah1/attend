const { EntitySchema } = require('typeorm');

const School = new EntitySchema({
    name: 'School',
    tableName: 'schools',
    columns: {
        school_id: {
            type: 'uuid',
            primary: true,
            generated: 'uuid',
        },
        school_name: {
            type: 'varchar',
            nullable: false,
        },
        region: {
            type: 'varchar',
            nullable: true,
        },
        is_legit_customer: {
            type: 'boolean',
            default: false,
        },
        trial_expires_at: {
            type: 'datetime',
            nullable: true,
        },
        status_reason: {
            type: 'varchar',
            nullable: true,
        },
        created_at: {
            type: 'datetime',
            createDate: true,
        },
    },
    relations: {
        students: {
            type: 'one-to-many',
            target: 'Student',
            inverseSide: 'school',
        },
        keys: {
            type: 'one-to-many',
            target: 'Key',
            inverseSide: 'school',
        },
    },
});

module.exports = School;
