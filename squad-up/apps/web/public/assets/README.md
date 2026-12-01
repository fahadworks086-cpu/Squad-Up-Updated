# SquadUp Assets Directory

This folder is for static files and media assets (images, logos, team badges, banners, tournament logos, app icons, and sounds).

---

## Folder Structure

```
apps/web/
├── public/
│   └── assets/                     # Static assets served at "/assets/..."
│       ├── images/                 # App logos, background patterns, banners
│       │   └── logo.svg            # Official SquadUp vector emblem
│       ├── icons/                  # Custom icons, category badges
│       ├── tournaments/            # Tournament banners and trophies
│       └── teams/                  # Team jerseys, club crests
└── src/
    └── assets/                     # Bundled assets for direct React import
        ├── index.ts                # Helper exports & asset path constants
        ├── images/                 # Component-specific SVGs / PNGs
        └── icons/                  # Custom UI icons
```

---

## How to Reference Assets in Code

### Option 1: Direct Static URL (from `public/assets/`)
Recommended for dynamic user uploads, placeholders, and standard static paths:
```tsx
<img src="/assets/images/logo.svg" alt="SquadUp Logo" className="w-12 h-12" />
```

### Option 2: Centralized Constants
```tsx
import { ASSET_PATHS } from '@/assets';

<img src={ASSET_PATHS.logo} alt="Logo" />
```

### Option 3: Bundled Import (from `src/assets/`)
Vite will automatically optimize, hash, and bundle the image for production:
```tsx
import logoImg from '@/assets/images/logo.png';

<img src={logoImg} alt="Logo" />
```
