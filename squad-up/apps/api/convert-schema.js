const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, 'prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

// Remove all enum definitions
schema = schema.replace(/enum \w+ {[\s\S]*?}/g, '');

// Convert @db.Uuid to nothing, since SQLite uses String for UUIDs
schema = schema.replace(/@db\.Uuid/g, '');

// Convert Json to String
schema = schema.replace(/Json\?/g, 'String?');
schema = schema.replace(/Json/g, 'String');

// Convert String[] to String (we will just store comma separated or JSON string)
schema = schema.replace(/String\[\]/g, 'String');

// Convert Enum types to String in the models
const enums = [
  'UserRole', 'TournamentFormat', 'TournamentStatus', 'TournamentVisibility',
  'MatchStatus', 'MatchEventType', 'PaymentMethod', 'PaymentStatus',
  'RegistrationStatus', 'PlayerPosition', 'PreferredFoot', 'CommunityRole'
];

for (const e of enums) {
  // Replace `type UserRole` with `type String`
  const regex = new RegExp(`\\b${e}\\b`, 'g');
  schema = schema.replace(regex, 'String');
}

fs.writeFileSync(schemaPath, schema);
console.log('Schema converted to SQLite compatible format.');
