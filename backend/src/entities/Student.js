const { EntitySchema } = require('typeorm');

const Student = new EntitySchema({
    name: 'Student',
    tableName: 'students',
    columns: {
        student_id: {
            type: 'integer',
            primary: true,
            generated: 'increment',
        },
        school_id: {
            type: 'uuid',
            nullable: false,
        },
        student_token: {
            type: 'varchar',
            unique: true,
            nullable: false,
        },
        local_id: {
            type: 'varchar',
            nullable: false,
        },
        full_name: {
            type: 'varchar',
            nullable: false,
        },
        class_token: {
            type: 'varchar',
            nullable: true,
        },
        status: {
            type: 'varchar',
            enum: ['active', 'inactive'],
            default: 'active',
        },
        effective_from: {
            type: 'date',
            nullable: false,
        },
        effective_to: {
            type: 'date',
            nullable: true,
        },
        attributes_hash: {
            type: 'varchar',
            nullable: false,
        },
        created_at: {
            type: 'datetime',
            createDate: true,
        },
        updated_at: {
            type: 'datetime',
            updateDate: true,
        },
    },
    relations: {
        school: {
            type: 'many-to-one',
            target: 'School',
            joinColumn: { name: 'school_id' },
            onDelete: 'CASCADE',
        },
        class: {
            type: 'many-to-one',
            target: 'Class',
            joinColumn: { name: 'class_token', referencedColumnName: 'class_token' },
            nullable: true,
        },
        attendances: {
            type: 'one-to-many',
            target: 'Attendance',
            inverseSide: 'student',
        },
    },
    indices: [
        { columns: ['school_id', 'student_token'], unique: true },
    ],
});

module.exports = Student;
