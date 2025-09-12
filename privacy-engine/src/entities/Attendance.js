const { EntitySchema } = require("typeorm");

/**
 * Attendance entity schema
 */
const AttendanceSchema = new EntitySchema({
    name: "Attendance",
    tableName: "attendance_local",
    columns: {
        id: {
            primary: true,
            type: "integer",
            generated: "increment"
        },
        student_token: {
            type: "text"
        },
        att_date: {
            type: "date"
        },
        period: {
            type: "text",
            nullable: true
        },
        status: {
            type: "text",
            enum: ["present", "absent", "late"]
        },
        reason_code: {
            type: "text",
            nullable: true
        },
        marked_by: {
            type: "text",
            nullable: true
        },
        created_at: {
            type: "datetime",
            createDate: true
        }
    },
    indices: [
        {
            name: "idx_attendance_date",
            columns: ["att_date"]
        },
        {
            name: "idx_attendance_student_date",
            columns: ["student_token", "att_date"]
        }
    ],
    relations: {
        student: {
            target: "Student",
            type: "many-to-one",
            joinColumn: {
                name: "student_token"
            }
        }
    }
});

module.exports = Attendance;