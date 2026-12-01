const fs = require('fs');
const path = require('path');

const files = [
  'src/pages/auth/LoginPage.tsx',
  'src/pages/communities/CommunitiesPage.tsx',
  'src/pages/fixtures/FixturesPage.tsx',
  'src/pages/matches/MatchCenterPage.tsx',
  'src/pages/payments/PaymentsPage.tsx',
  'src/pages/referees/RefereesPage.tsx',
  'src/pages/settings/SettingsPage.tsx',
  'src/pages/teams/TeamsPage.tsx',
  'src/pages/tournaments/TournamentsPage.tsx',
  'src/pages/venues/VenuesPage.tsx',
];

for (const file of files) {
  const fullPath = path.join(__dirname, file);
  if (!fs.existsSync(fullPath)) continue;
  let content = fs.readFileSync(fullPath, 'utf8');

  // Fix Input components to use e.target.value
  // We look for Input components that have onChange={(val) => setFormData({...formData, field: val})}
  content = content.replace(/<Input([^>]*?)onChange=\{\(val\) => setFormData\(\{\.\.\.formData, ([a-zA-Z]+): val( as any)?\}\)\}/g, '<Input$1onChange={(e) => setFormData({...formData, $2: e.target.value$3})}');

  // Fix Select components to use val
  // Actually they are already using val from previous script, so we just need to ensure Input is e.target.value
  
  // Wait, some Inputs might be on multiple lines.
  // A more robust way is to just do a regex replace on the entire file for Input elements:
  content = content.replace(/onChange=\{\(val\) => setFormData\(\{\.\.\.formData, ([a-zA-Z]+): val( as any)?\}\)\}/g, (match, p1, p2, offset, string) => {
    // Check if we are inside a <Select or <Input
    // Let's just find the closest tag before this match
    const before = string.substring(0, offset);
    const lastOpenTag = before.lastIndexOf('<');
    const tag = before.substring(lastOpenTag, lastOpenTag + 7);
    if (tag.startsWith('<Input')) {
      return `onChange={(e) => setFormData({...formData, ${p1}: e.target.value${p2 || ''}})}`;
    }
    return match; // keep val for Select
  });

  // Re-fix setEmail, setPassword etc
  content = content.replace(/<Input([^>]*?)onChange=\{\(val\) => setEmail\(val\)\}/g, '<Input$1onChange={(e) => setEmail(e.target.value)}');
  content = content.replace(/<Input([^>]*?)onChange=\{\(val\) => setPassword\(val\)\}/g, '<Input$1onChange={(e) => setPassword(e.target.value)}');
  content = content.replace(/<Input([^>]*?)onChange=\{\(val\) => setNewUserId\(val\)\}/g, '<Input$1onChange={(e) => setNewUserId(e.target.value)}');

  // One more pass for inputs just to be sure:
  content = content.replace(/onChange=\{\([a-zA-Z]+\) => ([a-zA-Z]+)\(val\)\}/g, (match, setter) => {
      return match;
  });

  // manual fixes for LoginPage
  if (file.includes('LoginPage.tsx')) {
    content = content.replace(/onChange=\{\([a-zA-Z]+\) => setEmail\([a-zA-Z]+\)\}/, 'onChange={(e) => setEmail(e.target.value)}');
    content = content.replace(/onChange=\{\([a-zA-Z]+\) => setPassword\([a-zA-Z]+\)\}/, 'onChange={(e) => setPassword(e.target.value)}');
  }

  if (file.includes('RefereesPage.tsx')) {
    content = content.replace(/onChange=\{\([a-zA-Z]+\) => setNewUserId\([a-zA-Z]+\)\}/, 'onChange={(e) => setNewUserId(e.target.value)}');
  }

  fs.writeFileSync(fullPath, content);
}
