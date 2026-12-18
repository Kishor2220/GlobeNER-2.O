import { db } from "../server/db";

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log("Tables:", tables);
// Do not print previously analyzed documents in diagnostic logs.
console.log("Analysis count:", db.prepare("SELECT COUNT(*) AS count FROM analysis_history").get());
db.close();
