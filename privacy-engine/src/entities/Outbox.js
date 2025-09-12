const { EntitySchema } = require("typeorm");

/**
 * Outbox entity schema
 */
const OutboxSchema = new EntitySchema({
    name: "Outbox",
    tableName: "outbox",
    columns: {
        id: {
            primary: true,
            type: "integer",
            generated: "increment"
        },
        type: {
            type: "text",
            enum: ["student", "attendance", "class"]
        },
        payload: {
            type: "text"
        },
        created_at: {
            type: "datetime",
            createDate: true
        },
        attempts: {
            type: "integer",
            default: 0
        },
        last_error: {
            type: "text",
            nullable: true
        },
        synced_at: {
            type: "datetime",
            nullable: true
        }
    },
    indices: [
        {
            name: "idx_outbox_type_synced",
            columns: ["type", "synced_at"]
        }
    ]
});

module.exports = Outbox;