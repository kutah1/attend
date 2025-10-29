PS C:\Users\james\Desktop\My folders\Attendance\attendance\backend2> npm run dev

> backend2@1.0.0 dev
> nodemon server.js

[nodemon] 3.1.10
[nodemon] to restart at any time, enter `rs`
[nodemon] watching path(s): *.*
[nodemon] watching extensions: js,mjs,cjs,json
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (8) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
Upload directories initialized (placeholder).
[dotenv@17.2.2] injecting env (0) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
{"level":"info","message":"Database migrations ran successfully!"}
{"level":"info","message":"Attendance backend listening on port 5000"}
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=7fd745c9-1eeb-4619-a3ba-6f86cd79629f 200 281.928 ms - 232
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=7fd745c9-1eeb-4619-a3ba-6f86cd79629f 200 281.928 ms - 232
Authentication middleware: (Placeholder) Allowing request.
 ms - 232
Authentication middleware: (Placeholder) Allowing request.
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=9f246078-5aad-4f17-aac1-f98a36a8818c 200 98.965 ms - 232
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 55.274 ms - 232
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T10:48:15.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTc_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T10:48:15.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcneeds_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T10:48:15.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcted_at`) values (0, '2025-10-29T10:48:15.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTca8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T10:48:15.813Z', 'dimona', '2025-10-29T10:48:15.813Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T10:48:15.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T10:48:15.813Z', 'dimona', '2025-10-29T10:48:15.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 46.104 ms - 581
[nodemon] restarting due to changes...
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (8) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
Upload directories initialized (placeholder).
[dotenv@17.2.2] injecting env (0) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
{"level":"info","message":"Database migrations ran successfully!"}        
{"level":"info","message":"Attendance backend listening on port 5000"}    
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 346.694 ms - 232
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table teachers_local, type update: insert into `teachers_local` (`approved`, `conflict_version`, `created_at`, `email`, `id`, `is_deleted`, `local_updated_at`, `needs_sync`, `role`, `school_id`, `server_updated_at`, `teacher_code`, `updated_at`) values (true, 0, '2025-10-29T10:57:22.362Z', 'jameskutah48@gmail.com', '7a686a4c-a45c-4b79-8e2f-72fb3c1f5e1b', false, '2025-10-29T10:57:21.083Z', 1, 'teacher', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', '2025-10-29T10:57:22.364Z', 'TCH001', '2025-10-29T10:57:22.363Z') - SQLITE_ERROR: table teachers_local has no column named local_updated_at","stack":"Error: insert into `teachers_local` (`approved`, `conflict_version`, `created_at`, `email`, `id`, `is_deleted`, `local_updated_at`, `needs_sync`, `role`, `school_id`, `server_updated_at`, `teacher_code`, `updated_at`) values (true, 0, '2025-10-29T10:57:22.362Z', 'jameskutah48@gmail.com', '7a686a4c-a45c-4b79-8e2f-72fb3c1f5e1b', false, '2025-10-29T10:57:21.083Z', 1, 'teacher', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', '2025-10-29T10:57:22.364Z', 'TCH001', '2025-10-29T10:57:22.363Z') - SQLITE_ERROR: table teachers_local has no column named local_updated_at"}
POST /sync/push 200 75.920 ms - 627
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 378.774 ms - 232
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:15:06.776Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:15:06.777Z', 'dimona', '2ae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:15:06.777Z', 'dimona', '2025-10-29T11:1ae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:15:06.777Z', 'dimona', '2025-10-29T11:15:06.777Z') - SQLITE_ERROR: table schools has no column named conflict_version"}        
POST /sync/push 200 46.481 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 223.605 ms - 232       
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:26:27.674Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:26:27.674Z', 'dimona', '2025-10-29T11:26:27.674Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:26:27.674Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:26:27.674Z', 'dimona', '2025-10-29T11:26:27.674Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 32.416 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 219.278 ms - 232       
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:39:31.456Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:39:31.456Z', 'dimona', '2025-10-29T11:39:31.456Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:39:31.456Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:39:31.456Z', 'dimona', '2025-10-29T11:39:31.456Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 22.698 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 114.956 ms - 232
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:49:05.274Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:49:05.274Z', 'dimona', '2025-10-29T11:49:05.274Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:49:05.274Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:49:05.274Z', 'dimona', '2025-10-29T11:49:05.274Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 27.188 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 257.948 ms - 232
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:53:19.382Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:53:19.382Z', 'dimona', '2025-10-29T11:53:19.382Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T11:53:19.382Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T11:53:19.382Z', 'dimona', '2025-10-29T11:53:19.382Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 40.331 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 263.722 ms - 232
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:03:28.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:03:28.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:03:28.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:03:28.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:03:28.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:03:28.813Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:03:28.813Z', 'dimona', '2025-10-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
-29T12:03:28.813Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 92.716 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 215.042 ms - 232       
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:06:35.871Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:06:35.871Z', 'dimona', '2025-10-29T12:06:35.871Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:06:35.871Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:06:35.871Z', 'dimona', '2025-10-29T12:06:35.871Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 25.874 ms - 581
Authentication middleware: (Placeholder) Allowing request.
GET /sync/pull?schoolId=f4066835-afca-4fa4-9aae-3a8aabaa363c 200 91.209 ms - 232        
Authentication middleware: (Placeholder) Allowing request.
{"code":"SQLITE_ERROR","errno":1,"level":"error","message":"Error processing change for table schools, type update: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:22:36.349Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:22:36.349Z', 'dimona', '2025-10-29T12:22:36.349Z') - SQLITE_ERROR: table schools has no column named conflict_version","stack":"Error: insert into `schools` (`conflict_version`, `created_at`, `id`, `is_deleted`, `local_updated_at`, `name`, `needs_sync`, `plan_code`, `secret_key`, `server_updated_at`, `slug`, `updated_at`) values (0, '2025-10-29T12:22:36.349Z', 'f4066835-afca-4fa4-9aae-3a8aabaa363c', false, '2025-10-29T10:47:31.725Z', 'dimona', 1, 'FREE', 'MTcxOGIxNTk1Yjg3OGU3OTZmMDg5YzkwNmM5YzhkZTE=', '2025-10-29T12:22:36.349Z', 'dimona', '2025-10-29T12:22:36.349Z') - SQLITE_ERROR: table schools has no column named conflict_version"}
POST /sync/push 200 62.167 ms - 581











