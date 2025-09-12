const { EntitySchema } = require("typeorm");

/**
 * Class entity schema
 */
const ClassSchema = new EntitySchema({
    name: "Class",
    tableName: "classes_local",
    columns: {
        class_token: {
            primary: true,
            type: "text"
        },
        class_name: {
            type: "text",
            unique: true
        },
        year_group: {
            type: "text",
            nullable: true
        },
        created_at: {
            type: "datetime",
            createDate: true
        }
    }
});

module.exports = Class;