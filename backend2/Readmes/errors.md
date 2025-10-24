[nodemon] starting `node server.js`
file:///C:/Users/james/Desktop/My%20folders/Attendance/attendance/backend2/routes/students.js:3
import { upload } from '../controllers/studentController.js'; // Import upload middleware
         ^^^^^^
SyntaxError: The requested module '../controllers/studentController.js' does not provide an export named 'upload'
    at ModuleJob._instantiate (node:internal/modules/esm/module_job:182:21)
    at async ModuleJob.run (node:internal/modules/esm/module_job:266:5)
    at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:644:26)
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:117:5)

Node.js v22.16.0
[nodemon] app crashed - waiting for file changes before starting...