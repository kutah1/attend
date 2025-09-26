Applying JS migration: 20250925_add_password_hash
Failed to apply JS migration 20250925_add_password_hash: TypeError [ERR_INVALID_MODULE_SPECIFIER]: Invalid module "..\migrations\20250925_add_password_hash.js" is not a valid package name imported from C:\Users\james\Desktop\attendance\backend2\config\migrations.js
    at parsePackageName (node:internal/modules/package_json_reader:211:11)
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:222:53)      
    at packageResolve (node:internal/modules/esm/resolve:768:81)
    at moduleResolve (node:internal/modules/esm/resolve:854:18)
    at defaultResolve (node:internal/modules/esm/resolve:984:11)
    at ModuleLoader.defaultResolve (node:internal/modules/esm/loader:780:12)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:704:25)
    at ModuleLoader.resolve (node:internal/modules/esm/loader:687:38)
    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:305:38)     
    at onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:643:36) {      
  code: 'ERR_INVALID_MODULE_SPECIFIER'
}
Error running migrations: TypeError [ERR_INVALID_MODULE_SPECIFIER]: Invalid module "..\migrations\20250925_add_password_hash.js" is not a valid package name imported from C:\Users\james\Desktop\attendance\backend2\config\migrations.js
    at parsePackageName (node:internal/modules/package_json_reader:211:11)
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:222:53)      
    at packageResolve (node:internal/modules/esm/resolve:768:81)
    at moduleResolve (node:internal/modules/esm/resolve:854:18)
    at defaultResolve (node:internal/modules/esm/resolve:984:11)
    at ModuleLoader.defaultResolve (node:internal/modules/esm/loader:780:12)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:704:25)
    at ModuleLoader.resolve (node:internal/modules/esm/loader:687:38)
    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:305:38)     
    at onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:643:36) {      
  code: 'ERR_INVALID_MODULE_SPECIFIER'
}
Failed to initialize database or run migrations: TypeError [ERR_INVALID_MODULE_SPECIFIER]: Invalid module "..\migrations\20250925_add_password_hash.js" is not a valid package name imported from C:\Users\james\Desktop\attendance\backend2\config\migrations.js       
    at parsePackageName (node:internal/modules/package_json_reader:211:11)
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:222:53)      
    at packageResolve (node:internal/modules/esm/resolve:768:81)
    at moduleResolve (node:internal/modules/esm/resolve:854:18)
    at defaultResolve (node:internal/modules/esm/resolve:984:11)
    at ModuleLoader.defaultResolve (node:internal/modules/esm/loader:780:12)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:704:25)
    at ModuleLoader.resolve (node:internal/modules/esm/loader:687:38)
    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:305:38)     
    at onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:643:36) {      
  code: 'ERR_INVALID_MODULE_SPECIFIER'
}
[nodemon] app crashed - waiting for file changes before starting...

Check if the above error has been resolved in the backend2 folder and all col
But first go through the supabase schema .md file to understand the requirements of the cloud storage
Then understand the local storage schema very well to understand the architecture , when done move into
all readme files in the backend2 to understand before proposing the fixes 
Analyze backend and check for endpoints and update the postman.md to have
all endpoints and sample data for testing then 
check all the non piis that are supposed to sync to the supabase schema and I think that some 
do not sync to the schema so write all that plan in the FIX_PLAN.md in detail like 
a software engineer , a project manager and an architect for softwares