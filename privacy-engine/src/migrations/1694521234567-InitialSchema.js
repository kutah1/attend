const { MigrationInterface, QueryRunner, Table, TableIndex } = require("typeorm");

module.exports = class InitialSchema1694521234567 {
    async up(queryRunner) {
        // Students table
        await queryRunner.createTable(new Table({
            name: "students_local",
            columns: [
                {
                    name: "student_token",
                    type: "text",
                    isPrimary: true
                },
                {
                    name: "local_id",
                    type: "text",
                    isUnique: true
                },
                {
                    name: "full_name",
                    type: "text"
                },
                {
                    name: "class_token",
                    type: "text"
                },
                {
                    name: "status",
                    type: "text",
                    default: "'active'"
                },
                {
                    name: "effective_from",
                    type: "date",
                    isNullable: true
                },
                {
                    name: "effective_to",
                    type: "date",
                    isNullable: true
                },
                {
                    name: "attributes_hash",
                    type: "text",
                    isNullable: true
                },
                {
                    name: "created_at",
                    type: "datetime",
                    default: "CURRENT_TIMESTAMP"
                },
                {
                    name: "updated_at",
                    type: "datetime",
                    default: "CURRENT_TIMESTAMP"
                }
            ]
        }), true);

        // Classes table
        await queryRunner.createTable(new Table({
            name: "classes_local",
            columns: [
                {
                    name: "class_token",
                    type: "text",
                    isPrimary: true
                },
                {
                    name: "class_name",
                    type: "text",
                    isUnique: true
                },
                {
                    name: "year_group",
                    type: "text",
                    isNullable: true
                },
                {
                    name: "created_at",
                    type: "datetime",
                    default: "CURRENT_TIMESTAMP"
                }
            ]
        }), true);

        // Attendance table
        await queryRunner.createTable(new Table({
            name: "attendance_local",
            columns: [
                {
                    name: "id",
                    type: "integer",
                    isPrimary: true,
                    isGenerated: true,
                    generationStrategy: "increment"
                },
                {
                    name: "student_token",
                    type: "text"
                },
                {
                    name: "att_date",
                    type: "date"
                },
                {
                    name: "period",
                    type: "text",
                    isNullable: true
                },
                {
                    name: "status",
                    type: "text"
                },
                {
                    name: "reason_code",
                    type: "text",
                    isNullable: true
                },
                {
                    name: "marked_by",
                    type: "text",
                    isNullable: true
                },
                {
                    name: "created_at",
                    type: "datetime",
                    default: "CURRENT_TIMESTAMP"
                }
            ],
            foreignKeys: [
                {
                    columnNames: ["student_token"],
                    referencedTableName: "students_local",
                    referencedColumnNames: ["student_token"]
                }
            ]
        }), true);

        // Outbox table
        await queryRunner.createTable(new Table({
            name: "outbox",
            columns: [
                {
                    name: "id",
                    type: "integer",
                    isPrimary: true,
                    isGenerated: true,
                    generationStrategy: "increment"
                },
                {
                    name: "type",
                    type: "text"
                },
                {
                    name: "payload",
                    type: "text"
                },
                {
                    name: "created_at",
                    type: "datetime",
                    default: "CURRENT_TIMESTAMP"
                },
                {
                    name: "attempts",
                    type: "integer",
                    default: 0
                },
                {
                    name: "last_error",
                    type: "text",
                    isNullable: true
                },
                {
                    name: "synced_at",
                    type: "datetime",
                    isNullable: true
                }
            ]
        }), true);

        // Create indices
        await queryRunner.createIndex("students_local", new TableIndex({
            name: "idx_students_class",
            columnNames: ["class_token"]
        }));

        await queryRunner.createIndex("students_local", new TableIndex({
            name: "idx_students_status",
            columnNames: ["status"]
        }));

        await queryRunner.createIndex("attendance_local", new TableIndex({
            name: "idx_attendance_date",
            columnNames: ["att_date"]
        }));

        await queryRunner.createIndex("attendance_local", new TableIndex({
            name: "idx_attendance_student_date",
            columnNames: ["student_token", "att_date"]
        }));

        await queryRunner.createIndex("outbox", new TableIndex({
            name: "idx_outbox_type_synced",
            columnNames: ["type", "synced_at"]
        }));
    }

    async down(queryRunner) {
        await queryRunner.dropTable("attendance_local");
        await queryRunner.dropTable("students_local");
        await queryRunner.dropTable("classes_local");
        await queryRunner.dropTable("outbox");
    }
}