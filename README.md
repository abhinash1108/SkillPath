# SkillPath Courses Component

A self-contained **Framer React / TypeScript** component that fetches, displays, filters, and sorts courses dynamically with localized currency detection and responsive layout animations.

## ✨ Features

- **Dynamic Data Fetching**: Retrieves real-time course catalog and geolocation/country codes via GET requests.
- **Runtime Type Safety**: Validates JSON payloads at runtime to ensure rock-solid stability against malformed API data.
- **Currency Localization**: Automatically formats course pricing according to detected country (`INR` for India, `USD` for US, with dual-currency fallback when detection is unavailable).
- **Interactive Search & Sorting**: Instant real-time filtering by course title and category, with sorting by price (Default, Low to High, High to Low).
- **Responsive Layout**: Adapts smoothly to 1, 2, or 3 column grid systems depending on the container width using `ResizeObserver`.
- **Skeleton Shimmer Loading States**: Accessible loading skeleton animations with full `prefers-reduced-motion` support.
- **Error Recovery**: Graceful error handling with interactive retry functionality.
- **Framer Property Controls**:
  - `showRefundableBadge`: Toggle visibility of the "Refundable" badge on eligible courses (`Boolean`).
  - `cardRadius`: Customize card border radius (`Number`, 0–32px).
- **Framer Motion Animations**: Viewport entry and hover motion effects for active cards, with reduced-motion safety.
- **Accessibility (a11y)**: Screen-reader status live region (`aria-live="polite"`) and descriptive ARIA attributes.

## 🚀 Getting Started

### Using in Framer

1. Create a new Code Component in your Framer project named `SkillpathCourses`.
2. Copy and paste the contents of `SkillpathCourses.tsx` into the editor.
3. Drag the component onto your canvas and adjust property controls in the right sidebar.

### API Endpoints

- **Course Data**: `https://syncsphere-hiv6.onrender.com/assignment/course-data`
- **Country Detection**: `https://syncsphere-hiv6.onrender.com/assignment/country-code`

## 🛠️ Property Controls

| Control Name | Type | Default | Options / Range | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Refundable** | Boolean | `true` | `Show` / `Hide` | Controls whether the refundable badge is rendered |
| **Card Radius** | Number | `12` | `0` – `32` (step: 1) | Adjusts the border radius of course cards |

## 📄 License

MIT
