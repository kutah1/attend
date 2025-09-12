const { EntitySchema } = require("typeorm");

/**
 * Student entity schema
 */
const StudentSchema = new EntitySchema({
    name: "Student",
    tableName: "students_local",
    columns: {
        student_token: {
            primary: true,
            type: "text"
        },
        local_id: {
            type: "text",
            unique: true
        },
        full_name: {
            type: "text"
        },
        class_token: {
            type: "text"
        },
        status: {
            type: "text",
            default: "active",
            enum: ["active", "inactive"]
        },
        effective_from: {
            type: "date",
            nullable: true
        },
        effective_to: {
            type: "date",
            nullable: true
        },
        attributes_hash: {
            type: "text",
            nullable: true
        },
        created_at: {
            type: "datetime",
            createDate: true
        },
        updated_at: {
            type: "datetime",
            updateDate: true
        }
    },
    indices: [
        {
            name: "idx_students_class",
            columns: ["class_token"]
        },
        {
            name: "idx_students_status",
            columns: ["status"]
        },
        {
            name: "idx_students_local_id",
            columns: ["local_id"]
        }
    ]
});

module.exports = Student;