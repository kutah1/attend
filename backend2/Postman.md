
# Testing the Sync Endpoints with Postman

This guide provides examples for testing the `POST /sync/push` and `GET /sync/pull` endpoints.

## Environment Setup

Before you start, make sure your Postman environment has the following variable set:

*   `BASE_URL`: `http://localhost:5000`

---

## 1. The `GET /sync/pull` Endpoint

This endpoint is used to fetch changes from the server. It's how the client gets updated data.

**Method:** `GET`
**URL:** `{{BASE_URL}}/sync/pull`

### Use Cases:

**A) Initial Sync (Get all data):**

This is what a client would do on its very first run. You make the request with no parameters.

```
GET {{BASE_URL}}/sync/pull
```

**B) Incremental Sync (Get changes since last sync):**

After a successful sync, the server returns a `newSyncAt` timestamp. You should use this timestamp in the next pull request to get only what has changed.

```
GET {{BASE_URL}}/sync/pull?lastSyncAt=2025-10-29T15:00:00.000Z
```

*(Replace the timestamp with the actual `newSyncAt` value from your last response.)*

---

## 2. The `POST /sync/push` Endpoint

This endpoint is used to send a batch of local changes (creations, updates, deletions) to the server.

**Method:** `POST`
**URL:** `{{BASE_URL}}/sync/push`

**Headers:**
*   `Content-Type`: `application/json`

**Body:**

The body must be a JSON object with a single key, `"changes"`, which is an array of change objects. The order of objects in the array matters if you are creating related data.

### Example: Creating a School and its Entire Structure

Here is a logical, step-by-step example of creating a new school, a class, a teacher, a student, and an attendance record all in a single, atomic request. You can copy and paste this directly into the "raw" JSON body in Postman.

**Note:** The `id` fields for all new records **must** be a valid UUID (GUID). The examples below use valid UUIDs.

```json

{

  "changes": [

    // Step 1: Create a new School

    {

      "type": "create",

      "table": "schools",

      "record": {

        "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",

        "name": "Northwood High School",

        "slug": "northwood-high",

        "secret_key": "super-secret-key-for-northwood",

        "created_at": "2025-10-29T15:30:00.000Z",

        "updated_at": "2025-10-29T15:30:00.000Z",

        "local_updated_at": "2025-10-29T15:30:00.000Z",

        "needs_sync": true

      }

    },



    // Step 2: Create a new Class within that School

    {

      "type": "create",

      "table": "classes",

      "record": {

        "id": "b47ac10b-58cc-4372-a567-0e02b2c3d480",

        "school_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479", // <-- Foreign key to the school above

        "name": "Grade 10 Math",

        "created_at": "2025-10-29T15:30:00.000Z",

        "updated_at": "2025-10-29T15:30:00.000Z",

        "local_updated_at": "2025-10-29T15:30:00.000Z",

        "needs_sync": true

      }

    },



    // Step 3: Create a new Teacher for that School

    {

      "type": "create",

      "table": "teachers_local",

      "record": {

        "id": "d47ac10b-58cc-4372-a567-0e02b2c3d481",

        "school_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479", // <-- Foreign key to the school

        "teacher_code": "TCH-JS-01",

        "first_name": "John",

        "last_name": "Smith",

        "email": "john.smith@example.com",

        "approved": "1",

        "created_at": "2025-10-29T15:30:00.000Z",

        "updated_at": "2025-10-29T15:30:00.000Z",

        "local_updated_at": "2025-10-29T15:30:00.000Z",

        "needs_sync": true

      }

    },



    // Step 4: Create a new Student and assign them to the Class

    {

      "type": "create",

      "table": "students_local",

      "record": {

        "id": "e47ac10b-58cc-4372-a567-0e02b2c3d482",

        "school_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479", // <-- Foreign key to the school

        "class_id": "b47ac10b-58cc-4372-a567-0e02b2c3d480",  // <-- Foreign key to the class

        "student_code": "STU-00123",

        "first_name": "Jane",

        "last_name": "Doe",

        "status": "enrolled",

        "created_at": "2025-10-29T15:30:00.000Z",

        "updated_at": "2025-10-29T15:30:00.000Z",

        "local_updated_at": "2025-10-29T15:30:00.000Z",

        "needs_sync": true

      }

    },



    // Step 5: Take an attendance mark for that Student

    {

      "type": "create",

      "table": "attendance",

      "record": {

        "id": "a47ac10b-58cc-4372-a567-0e02b2c3d483",

        "school_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",

        "class_id": "b47ac10b-58cc-4372-a567-0e02b2c3d480",

        "student_code": "STU-00123",

        "teacher_code": "TCH-JS-01",

        "date": "2025-10-29",

        "status": "present",

        "notes": "Arrived on time.",

        "created_at": "2025-10-29T15:30:00.000Z",

        "updated_at": "2025-10-29T15:30:00.000Z"

      }

    },



    // Step 6: Example of an UPDATE operation

    {

      "type": "update",

      "table": "students_local",

      "record": {

        "id": "e47ac10b-58cc-4372-a567-0e02b2c3d482", // <-- ID of the record to update

        "status": "withdrawn",

        "conflict_version": 0, // The current version on the client

        "updated_at": "2025-10-29T15:31:00.000Z",

        "local_updated_at": "2025-10-29T15:31:00.000Z",

        "needs_sync": true

      }

    },



    // Step 7: Example of a DELETE operation (Soft Delete)

    {

      "type": "delete",

      "table": "classes",

      "record": {

        "id": "b47ac10b-58cc-4372-a567-0e02b2c3d480", // <-- ID of the record to delete

        "updated_at": "2025-10-29T15:32:00.000Z",

        "local_updated_at": "2025-10-29T15:32:00.000Z",

        "needs_sync": true

      }

        }

      ]

    }

    ```

    

    ### Example: Updating a Single School Record

    

    This example shows how to update just one field (`name`) of an existing `schools` record. Remember to use an `id` that already exists in your database.

    

    ```json

    {

      "changes": [

        {

          "type": "update",

          "table": "schools",

          "record": {

            "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479", // <-- Use an ID of an existing school

            "name": "Northwood High School (Updated)",

            "conflict_version": 1, // Increment this if you're updating an existing record

            "updated_at": "2025-10-29T15:35:00.000Z",

            "local_updated_at": "2025-10-29T15:35:00.000Z",

            "needs_sync": true

          }

        }

      ]

    }

    ```

    

    ### Typical Testing Workflow

1.  **Push Changes:** Use the `POST /sync/push` request with the body above to create and modify data.
2.  **Verify Push:** Check the response from the push request. It should be a `200 OK` with a results array indicating success for each change.
3.  **Pull All Data:** Use the `GET /sync/pull` request (with no parameters) to perform an initial sync. Verify that all the data you created (except for the soft-deleted class) appears in the response.
4.  **Pull Incremental Data:** Take the `newSyncAt` timestamp from the previous pull response. Make another `GET /sync/pull` request, but this time add the `?lastSyncAt=<timestamp>` query parameter. The response should now be empty (or only contain records that have been modified since), proving that the incremental sync is working.
