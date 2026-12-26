// Runs before every test file and before dotenv, which never replaces a value that is already set.
// The address in .env can therefore not reach a test: only appHelper's in-memory server can.
process.env.MONGODB = 'mongodb://127.0.0.1:1/tests-use-the-in-memory-server?serverSelectionTimeoutMS=1500&connectTimeoutMS=1000';
