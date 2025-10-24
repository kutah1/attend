POST /schools 201 150.148 ms - 120
GET /schools 200 7.085 ms - 122
GET /schools/30d9dd53-27ce-401c-85ee-5efd75caba32 200 7.569 ms - 120
POST /schools/30d9dd53-27ce-401c-85ee-5efd75caba32 404 6.744 ms - 21
PUT /schools/30d9dd53-27ce-401c-85ee-5efd75caba32 200 287.354 ms - 127
POST /classes 201 271.814 ms - 192
GET /classes?school_id=9bfcd72d-4380-4bca-a1fb-1f1a639fc9e8 200 118.387 ms - 2
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
GET /schools 200 1130.877 ms - 129
GET /classes?school_id=30d9dd53-27ce-401c-85ee-5efd75caba32 200 6.097 ms - 194
GET /classes 200 9.155 ms - 194
POST /teachers 201 621.960 ms - 101
GET /teachers 200 13.577 ms - 258
Error in registerTeacher: Error: data and salt arguments required
    at Object.hash (C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\bcrypt.js:133:17)
    at C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\promises.js:26:12
    at new Promise (<anonymous>)
    at Object.promise (C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\promises.js:17:12)
    at Object.hash (C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\bcrypt.js:129:25)
    at registerTeacher (file:///C:/Users/james/Desktop/attendance/backend2/controllers/teacherController.js:26:39)       
POST /teachers 500 79.187 ms - 38
GET /schools 200 4.927 ms - 129
Error in registerTeacher: Error: data and salt arguments required
    at Object.hash (C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\bcrypt.js:133:17)
    at C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\promises.js:26:12
    at new Promise (<anonymous>)
    at Object.promise (C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\promises.js:17:12)
    at Object.hash (C:\Users\james\Desktop\attendance\backend2\node_modules\bcrypt\bcrypt.js:129:25)
    at registerTeacher (file:///C:/Users/james/Desktop/attendance/backend2/controllers/teacherController.js:26:39)       
POST /teachers 500 18.234 ms - 38




{
    "error": "Teacher not found"
} was the response for this endpoint  http://localhost:5000/attendance/mark


 {
    "error": "Teacher not found"
}
was also the response for http://localhost:5000/attendance/mark/bulk?teacher_code=TCHR-001&date=2025-09-24&school_id=30d9dd53-27ce-401c-85ee-5efd75caba32 post request

below that request in the POSTMAN.md  , all the request below fix them as well and the data is not syncing to supabase but first right a plan for this using your xp as a software engineering architect, project manager and software engineering here.... to create a systematic readme file on the plan to address on the problems and update the postman.md file too to fix errors there as well and logical errors
ensure you do not break existing code , you can analyze the supabaseSchema.md to understand the tables in the cloud database so that you can get understanding on how to implement the readme file logically.