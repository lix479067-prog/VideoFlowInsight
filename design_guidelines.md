# Design Guidelines - Video Streaming Platform

## Design Approach

**Reference-Based Approach**: Drawing inspiration from leading video streaming platforms (Netflix, YouTube, Pornhub) with emphasis on content discovery, thumbnail-focused browsing, and mobile-first experience.

**Core Principles**:
- Content-first design prioritizing video thumbnails
- Efficient browsing with minimal friction
- Mobile-optimized grid layouts
- Performance-focused with fast loading times

---

## Typography

**Font Stack**: 
- Primary: 'Inter' or 'Roboto' from Google Fonts
- Headings: 600-700 weight
- Body: 400-500 weight
- UI Elements: 500 weight

**Hierarchy**:
- Page Titles: text-2xl (24px) font-semibold
- Section Headers: text-lg (18px) font-semibold
- Video Titles: text-sm (14px) font-medium, line-clamp-2
- Metadata (duration, views): text-xs (12px) font-normal
- Navigation Labels: text-sm (14px) font-medium
- Admin Panel Headers: text-xl (20px) font-semibold
- Form Labels: text-sm (14px) font-medium
- Button Text: text-sm (14px) font-semibold

---

## Layout System

**Spacing Units**: Consistent use of Tailwind units - 2, 3, 4, 6, 8, 12, 16
- Component gaps: gap-3, gap-4
- Section padding: p-4, py-6, py-8
- Card padding: p-3, p-4
- Form spacing: space-y-4, space-y-6

**Grid System**:
- Mobile (base): 2 columns (grid-cols-2)
- Tablet (md): 3-4 columns (grid-cols-3 md:grid-cols-4)
- Desktop (lg): 5-6 columns (grid-cols-5 lg:grid-cols-6)
- Admin tables: Full width with responsive overflow

**Container Widths**:
- Mobile content: w-full with px-4
- Desktop max-width: max-w-7xl mx-auto
- Admin panels: max-w-6xl mx-auto
- Forms: max-w-md mx-auto

---

## Component Library

### Navigation
**Mobile Bottom Navigation** (Fixed):
- Height: h-16
- Icons: w-6 h-6
- 4-5 tabs with icon + label
- Active state indicated
- z-50 for layering

**Top Header**:
- Height: h-14
- Logo left, search center, user menu right
- Sticky positioning (sticky top-0)
- Search bar: rounded-full, expandable on mobile

**Admin Sidebar** (Desktop):
- Width: w-64
- Fixed left positioning
- Collapsible to w-16 (icon-only mode)
- Navigation items with icons

### Video Components
**Video Thumbnail Card**:
- Aspect ratio: aspect-video (16:9)
- Rounded corners: rounded-lg
- Hover effect: scale-105 transition
- Duration badge: absolute bottom-2 right-2, rounded px-2 py-1
- Title below: 2-line clamp
- Metadata row: views, upload date

**Video Grid Container**:
- Gap between cards: gap-3 md:gap-4
- Responsive columns as specified
- Lazy loading for performance

### Banner Ads
**Top Banner**:
- Full width (w-full)
- Aspect ratio: aspect-[16/5] or aspect-[21/9]
- Rounded: rounded-lg md:rounded-xl
- Margin: mb-4 md:mb-6
- Click tracking via data attributes
- Responsive image sizing

**Popup Ad Modal**:
- Centered overlay (fixed inset-0)
- Backdrop blur
- Close button: absolute top-4 right-4
- Ad container: max-w-2xl, rounded-xl
- Timer-based display logic

### Forms
**Login/Registration**:
- Card container: max-w-md, rounded-2xl, p-6 md:p-8
- Input fields: h-12, rounded-lg, px-4
- Phone input: Type tel with validation
- Password: Toggle visibility icon
- Submit button: w-full, h-12, rounded-lg
- Field spacing: space-y-4

**Admin Forms** (Video Upload/Edit):
- Two-column layout on desktop
- Input groups with labels
- URL preview functionality
- Category dropdown with multi-select
- Image URL input with preview
- Action buttons: Save (primary), Cancel (secondary), Delete (danger)

### Data Display
**Statistics Dashboard**:
- Stat cards: Grid layout (grid-cols-1 md:grid-cols-3)
- Card styling: rounded-xl, p-6
- Large numbers: text-3xl font-bold
- Labels: text-sm
- Icon indicators: w-8 h-8

**Traffic Table**:
- Responsive table with horizontal scroll on mobile
- Striped rows for readability
- Sortable columns
- Pagination: Bottom center, rounded buttons

**Analytics Charts**:
- Full width containers
- Height: h-64 md:h-80
- Use chart library (Chart.js via CDN)
- Responsive tooltips

### Buttons
**Primary Actions**:
- Height: h-10 md:h-12
- Padding: px-6 md:px-8
- Rounded: rounded-lg
- Font: font-semibold

**Secondary Actions**:
- Same dimensions as primary
- Border variant

**Icon Buttons**:
- Square: w-10 h-10
- Rounded: rounded-lg
- Icon size: w-5 h-5

### Overlays & Modals
**Video Player Modal**:
- Full screen on mobile
- Centered modal on desktop (max-w-5xl)
- 16:9 aspect ratio player
- Related videos sidebar (desktop only)
- Close button: Top-right, z-index layered

**Confirmation Dialogs**:
- Small modal: max-w-sm
- Centered content
- Two-button footer (Cancel, Confirm)

---

## Images

### Required Images:

**Logo**: 
- Header logo (SVG preferred, h-8)
- Admin sidebar logo (larger variant, h-10)

**Video Thumbnails**:
- Placeholder images for development
- Comment: `<!-- VIDEO THUMBNAIL: Use actual video preview/poster -->
- Aspect ratio 16:9 maintained
- Lazy loading attributes

**Banner Ad Placeholder**:
- Wide landscape format
- Comment: `<!-- BANNER AD: Admin-uploaded promotional image -->`

**User Avatars**:
- Default avatar icon for users without profile picture
- Size: w-10 h-10, rounded-full

**Empty States**:
- "No videos found" illustration
- "No statistics yet" for admin dashboard

---

## Responsive Breakpoints

- Mobile-first approach (base = mobile)
- Tablet: md: (768px)
- Desktop: lg: (1024px)
- Large desktop: xl: (1280px)

**Key Responsive Behaviors**:
- Bottom nav: Mobile only (hidden lg:hidden)
- Top header search: Compact on mobile, full on desktop
- Video grid: 2→3→4→6 columns progression
- Admin sidebar: Hidden on mobile, drawer on tablet, fixed on desktop
- Forms: Single column mobile, can use two columns on desktop

---

## Animations

**Minimal, Performance-Focused**:
- Thumbnail hover: `transition-transform duration-200 hover:scale-105`
- Button hover: Built-in smooth transitions
- Modal entry/exit: Fade + scale
- Loading states: Simple spinner (rotating border)
- NO scroll-triggered animations
- NO complex hero animations

---

## Accessibility

- Form inputs: Clear labels, proper type attributes
- Keyboard navigation: Tab order logical, focus states visible
- Color contrast: Sufficient contrast ratios throughout
- Alt text: All images and icons have descriptive text
- ARIA labels: Navigation, modals, interactive elements
- Touch targets: Minimum 44x44px on mobile