stagingService.js:48 Error processing staging entry: 
BulkError {name: 'BulkError', failures: Array(1), failuresByPos: Array(1), message: 'students_local.bulkPut(): 1 of 1 operations failed…key does not satisfy the uniqueness requirements.'}
failures
: 
[ConstraintError: Unable to add key to index 'student_code': at least one key does not satisfy the u…]
failuresByPos
: 
[ConstraintError: Unable to add key to index 'student_code': at least one key does not satisfy the u…]
message
: 
"students_local.bulkPut(): 1 of 1 operations failed. Errors: ConstraintError: Unable to add key to index 'student_code': at least one key does not satisfy the uniqueness requirements."
name
: 
"BulkError"
[[Prototype]]
: 
DexieError


BulkError {name: 'BulkError', failures: Array(1), failuresByPos: Array(1), message: 'students_local.bulkPut(): 1 of 1 operations failed…key does not satisfy the uniqueness requirements.'}