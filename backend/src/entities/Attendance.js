const { EntitySchema } = require('typeorm');

const Attendance = new EntitySchema({
    name: 'Attendance',
    tableName: 'attendance',
    columns: {
        id: {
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
            nullable: false,
        },
        att_date: {
            type: 'date',
            nullable: false,
        },
        period: {
            type: 'varchar',
            nullable: true,
        },
        status: {
            type: 'varchar',
            enum: ['present', 'absent', 'late'],
            nullable: false,
        },
        reason_code: {
            type: 'varchar',
            nullable: true,
        },
        created_at: {
            type: 'datetime',
            createDate: true,
        },
    },
    relations: {
        student: {
            type: 'many-to-one',
            target: 'Student',
            joinColumn: { name: 'student_token', referencedColumnName: 'student_token' },
            onDelete: 'CASCADE',
        },
    },
    indices: [
        { columns: ['student_token', 'att_date', 'period'], unique: true },
    ],
});

module.exports = Attendance;
