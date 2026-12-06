// Writes prisma/schema.postgres.prisma: the normal schema with the database switched from SQLite to PostgreSQL.
// Development and tests keep using SQLite (schema.prisma). The hosted server uses the generated file.
const fs = require('fs');
const path = require('path');

const source = path.join(__dirname, '..', 'prisma', 'schema.prisma');
const target = path.join(__dirname, '..', 'prisma', 'schema.postgres.prisma');

const schema = fs.readFileSync(source, 'utf8');
const pattern = /(datasource\s+db\s*\{[^}]*?provider\s*=\s*)"sqlite"/;
if (!pattern.test(schema)) {
  console.error('Could not find provider = "sqlite" in the datasource block of schema.prisma.');
  process.exit(1);
}
fs.writeFileSync(target, schema.replace(pattern, '$1"postgresql"'));
console.log('Wrote prisma/schema.postgres.prisma');
