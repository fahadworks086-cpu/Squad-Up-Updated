const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, 'prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

// Fix string defaults for enums
schema = schema.replace(/@default\(([A-Z_]+)\)/g, '@default("$1")');

// Fix String @default([]) to String @default("[]")
schema = schema.replace(/String(\s+)@default\(\[\]\)/g, 'String$1@default("[]")');

fs.writeFileSync(schemaPath, schema);
console.log('Fixed default values for SQLite.');
