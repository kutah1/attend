localSyncService.js:52  GET http://localhost:5000/api/sync/pull?schoolId=7fd745c9-1eeb-4619-a3ba-6f86cd79629f net::ERR_FAILED 404 (Not Found)

Access to XMLHttpRequest at 'http://localhost:5000/api/sync/pull?schoolId=7fd745c9-1eeb-4619-a3ba-6f86cd79629f' from origin 'http://localhost:5173' has been blocked by CORS policy: The value of the 'Access-Control-Allow-Origin' header in the response must not be the wildcard '*' when the request's credentials mode is 'include'. The credentials mode of requests initiated by the XMLHttpRequest is controlled by the withCredentials attribute.

happened in backend: GET /api/sync/pull?schoolId=7fd745c9-1eeb-4619-a3ba-6f86cd79629f 404 433.074 ms - 21
GET /api/sync/pull?schoolId=7fd745c9-1eeb-4619-a3ba-6f86cd79629f 404 2.513 ms - 21
GET /api/sync/pull?schoolId=9f246078-5aad-4f17-aac1-f98a36a8818c 404 1.543 ms - 21
