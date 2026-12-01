const fs = require('fs');
const path = require('path');

const enums = [
  'UserRole', 'TournamentFormat', 'TournamentStatus', 'TournamentVisibility',
  'MatchStatus', 'MatchEventType', 'PaymentMethod', 'PaymentStatus',
  'RegistrationStatus', 'PlayerPosition', 'PreferredFoot', 'CommunityRole'
];

function walk(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walk(dirPath, callback) : callback(dirPath);
  });
}

walk(path.join(__dirname, 'src'), (filePath) => {
  if (filePath.endsWith('.ts')) {
    let content = fs.readFileSync(filePath, 'utf8');
    let hasChanges = false;
    
    // Find imports from '@prisma/client'
    const importRegex = /import\s+{([^}]+)}\s+from\s+['"]@prisma\/client['"]/g;
    
    content = content.replace(importRegex, (match, importsStr) => {
      const imports = importsStr.split(',').map(s => s.trim()).filter(Boolean);
      const prismaImports = [];
      const typesImports = [];
      
      for (const imp of imports) {
        if (enums.includes(imp)) {
          typesImports.push(imp);
        } else {
          prismaImports.push(imp);
        }
      }
      
      if (typesImports.length === 0) return match;
      hasChanges = true;
      
      let replacement = '';
      if (prismaImports.length > 0) {
        replacement += `import { ${prismaImports.join(', ')} } from '@prisma/client';\n`;
      }
      if (typesImports.length > 0) {
        replacement += `import { ${typesImports.join(', ')} } from '@squadup/types';`;
      }
      return replacement;
    });
    
    if (hasChanges) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Updated ${filePath}`);
    }
  }
});
