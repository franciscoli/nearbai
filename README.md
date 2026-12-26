# 🧭 nearbai (Field Atlas)

A retro **16-bit pixel-art** mobile walking & discovery companion built with **React Native (Expo)**, **Google Places API (New)**, **Google Routes API**, **Gemini**, and **ElevenLabs Text-to-Speech**.

---

## ✨ Features

### 📡 Mode 01 — Nearby Radar
- **GPS or Manual Coordinates**: Uses your live location or lets you type custom latitude/longitude.
- **Adjustable Radius**: Quick chips (`1`, `2`, `5`, `10`, `25 km`) or any custom distance up to `50 km`.
- **Place Categories**: Filter by **Restaurants**, **Monuments**, **Museums**, **Cafes**, **Parks**, and **Attractions**.
- **Weighted Top-Rated Ranking**: Uses a density-adaptive Bayesian rating so high-review landmarks outrank low-review outliers, while still working in small remote towns.
- **Route Me There**: One tap opens walking directions in Maps from your location.

### 🗺️ Mode 02 — Route Discovery
- **Tap-to-Pin Walking Routes**: Drop **Origin (A)** and **Destination (B)** pins directly on a custom-styled map and calculate a walking path.
- **POI Discovery Along Route**: Finds top-rated spots within an adjustable corridor (`200 m` – `5 km`), with numbered pixel map pins matching numbered list cards, minimum-star filters, **Load More POIs**, **long-press** detail modals, and **Discard**.
- **🪱 The Worm & Fips (Postcard Must-Sees)**: Toggle **★ Worm Postcards** (or select **The Worm**) to have `gemini-2.5-pro` curate iconic city postcard destinations—rendered on **tilt-reactive holographic silver cards** (with a **Battery Save** GBA corner-glint mode).
- **20 m Pre-Fetch & 5 m Audio Guide**: Silently prepares the guide's story and ElevenLabs MP3 at **20 meters**, then chimes, vibrates, and plays it at **5 meters** with an animated talking pixel-art portrait.
- **Follow-Up Questions**: Ask your active guide follow-up questions in character, with synchronized text + voice playback.
- **Debug Point C**: Drop a simulated position pin (`[DBG] Pin C (Sim)`) or snap straight to Stop #1 to test proximity triggers from anywhere.

---

## 🎨 Visuals & Guides

| Mode 01: Nearby Radar | Mode 02: Route Discovery | Guide Selection |
| :---: | :---: | :---: |
| ![Nearby Radar](assets/btn-radar.png) | ![Route Discovery](assets/btn-treasure-map.png) | ![Select Guide](assets/btn-guides.png) |

### Meet the Guides
| Avatar | Guide | Specialty |
| :---: | :--- | :--- |
| <img src="assets/guides/tour-guide.png" width="48" /> | **The Tour Guide** | Points of interest & local highlights |
| <img src="assets/guides/history-professor.png" width="48" /> | **The History Professor** | Museums, castles, forts & historical landmarks |
| <img src="assets/guides/chef.png" width="48" /> | **The Chef** | Restaurants & culinary traditions *(with French flair)* |
| <img src="assets/guides/disco-dancer.png" width="48" /> | **The Disco Dancer** | Bars & nightclubs *(switches UI to a 70s Night Disco theme)* |
| <img src="assets/guides/artist.png" width="48" /> | **The Artist** | Museums, art galleries & coffee shops |
| <img src="assets/guides/owl.png" width="48" /> | **The Owl** | Natural & panoramic sightseeing |
| <img src="assets/guides/worm.png" width="48" /> | **The Worm (& Fips)** | City postcard must-sees & past-life adventures |

> *Hint: There is also a secret guide unlocked via a `2 → 5 → 1 → 1` combo in **Select Guide**.*

---

## 🚀 Getting Started

1. **Install dependencies**:
   ```sh
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your keys:
   ```env
   EXPO_PUBLIC_GOOGLE_PLACES_API_KEY=your_google_places_api_key_here
   EXPO_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here
   EXPO_PUBLIC_ELEVEN_LABS_API_KEY=your_eleven_labs_api_key_here
   ```
   *(Enable **Places API (New)** and **Routes API** in Google Cloud Console.)*

3. **Run the app**:
   ```sh
   npm start
   ```
   Open in **Expo Go** on iOS or Android (or `npx expo start --tunnel` for remote testing).

---

## 🛠️ Tech Stack
- **Expo SDK 58** & **React Native** (TypeScript)
- `expo-location` · `expo-audio` · `expo-speech` · `expo-sensors` · `expo-linear-gradient` · `expo-file-system` · `expo-navigation-bar` · `react-native-maps`
- **Google Places API (New)** · **Google Routes API** · **Google Gemini** · **ElevenLabs TTS**
