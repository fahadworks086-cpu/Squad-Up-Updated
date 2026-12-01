const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, searchRegex, replaceValue) {
  const fullPath = path.join(__dirname, filePath);
  let content = fs.readFileSync(fullPath, 'utf8');
  content = content.replace(searchRegex, replaceValue);
  fs.writeFileSync(fullPath, content);
}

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
  replaceInFile(file, /message: /g, 'title: ');
}

replaceInFile('src/pages/payments/PaymentsPage.tsx', /ArrowLeftLeft/g, '');
replaceInFile('src/pages/payments/PaymentsPage.tsx', /,  }/g, ' }');
replaceInFile('src/services/api.ts', /import\.meta\.env/g, '(import.meta as any).env');
replaceInFile('src/pages/matches/MatchCenterPage.tsx', /import\.meta\.env/g, '(import.meta as any).env');
replaceInFile('src/pages/tournaments/TournamentsPage.tsx', /GROUP_AND_KNOCKOUT/g, 'GROUP_KNOCKOUT');
replaceInFile('src/pages/tournaments/TournamentsPage.tsx', /\{ value: TournamentStatus.REGISTRATION_CLOSED, label: 'Reg Closed' \},/g, '');
replaceInFile('src/pages/referees/RefereesPage.tsx', /queryFn: refereesApi.getAll/g, 'queryFn: async () => (await refereesApi.getAll()).data');

// Fix e.target.value as any in places where it was failing (though we already used 'as any' mostly, but we can fix the ts-ignore or similar)
// Actually the error was: src/pages/auth/LoginPage.tsx(64,40): error TS2339: Property 'target' does not exist on type 'string'.
// This is because our Select component passes the raw string `value`, not an event `e`!
// Let's fix Select component usage in all files.
const selectRegex = /onChange=\{\(e\) => set[a-zA-Z]+\(\{\.\.\.formData, [a-zA-Z]+: e\.target\.value.*\}\)\}/g;
for (const file of files) {
  let content = fs.readFileSync(path.join(__dirname, file), 'utf8');
  content = content.replace(/onChange=\{\(e\) => setFormData\(\{\.\.\.formData, ([a-zA-Z]+): e\.target\.value( as any)?\}\)\}/g, 'onChange={(val) => setFormData({...formData, $1: val$2})}');
  content = content.replace(/onChange=\{\(e\) => setSelectedTournamentId\(e\.target\.value\)\}/g, 'onChange={(val) => setSelectedTournamentId(val as string)}');
  content = content.replace(/onChange=\{\(e\) => updateStatusMutation\.mutate\(\{ id: tournament\.id, status: e\.target\.value \}\)\}/g, 'onChange={(val) => updateStatusMutation.mutate({ id: tournament.id, status: val as string })}');
  content = content.replace(/onChange=\{\(e\) => setRole\(e\.target\.value as UserRole\)\}/g, 'onChange={(val) => setRole(val as UserRole)}');
  fs.writeFileSync(path.join(__dirname, file), content);
}
