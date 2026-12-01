const fs = require('fs');
const path = require('path');

const directoryPath = path.join(__dirname, 'src');

const replacements = [
  { regex: /bg-\[#141416\](\/80)?/g, replacement: 'bg-surface' },
  { regex: /bg-\[#0A0A0B\]/g, replacement: 'bg-background' },
  { regex: /bg-\[#1C1C1F\](\/50)?/g, replacement: 'bg-background' },
  { regex: /border-\[#2A2A2E\]/g, replacement: 'border-border' },
  { regex: /text-\[#A1A1AA\]/g, replacement: 'text-text-secondary' },
  { regex: /text-\[#22C55E\]/g, replacement: 'text-accent' },
  { regex: /text-\[#EF4444\]/g, replacement: 'text-danger' },
  { regex: /text-white/g, replacement: 'text-text-primary' },
  { regex: /bg-\[#22C55E\]/g, replacement: 'bg-accent' },
  { regex: /hover:bg-\[#2A2A2E\]/g, replacement: 'hover:bg-border' },
  { regex: /hover:bg-\[#1C1C1F\]/g, replacement: 'hover:bg-background' },
  { regex: /focus:border-\[#22C55E\]/g, replacement: 'focus:border-accent' },
  { regex: /bg-gradient-to-r from-white to-\[#22C55E\] bg-clip-text text-transparent/g, replacement: 'text-text-primary' },
  { regex: /border-\[#22C55E\]/g, replacement: 'border-accent' },
  { regex: /bg-\[#EF4444\]\/10/g, replacement: 'bg-red-50' }
];

function processDirectory(directory) {
  const files = fs.readdirSync(directory);
  
  files.forEach(file => {
    const fullPath = path.join(directory, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let originalContent = content;
      
      replacements.forEach(({ regex, replacement }) => {
        content = content.replace(regex, replacement);
      });
      
      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated: ${fullPath}`);
      }
    }
  });
}

processDirectory(directoryPath);
console.log("Done");
