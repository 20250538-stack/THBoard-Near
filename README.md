# BoardNear: Boarding House Finder

Map-based boarding house search and messaging for students, workers and other renters, without Facebook scrolling.

Live demo: https://20250538-stack.github.io/THBoard-Near/

## Problem

- Students, workers and other renters have to ask around or scroll through Facebook posts to find a room near their school, workplace or the city, which is slow and scattered.
- It is hard to tell how far a room is, or whether it has WiFi or a private bathroom, until you visit or message the landlord.
- Owner have no organized platform to post available and reach potential renters.

## Target Users

Students; Workers (employees, teachers, staff); Other Renters; Boarding House Landlords

## Solution

A centralized web platform where landlords post rooms with a photo, price and map pin, and renters browse them on a map, filter by what matters to them, and message the landlord without leaving the page.

## Main Feature

Renters can see every room on a map with 250 m, 500 m and 1 km distance rings, filter and sort by price and distance, save favorites, and message landlords, while landlords post rooms by tapping the map and the address fills in automatically.

## Pages

- Homepage: Introduction to BoardNear with links to browse or post a room.
- Find Rooms: Map and room list with filters (price, distance, WiFi, private bathroom), sorting (nearest or cheapest), favorites, and a room view with photo, price and walking time.
- Post a Room: Landlord form with photo, price and a map pin. The address fills in when the map is tapped and can still be edited.
- Login / Sign Up: Email and password login, sign up and forgot password. Google Sign-In is optional.
- Messages: Chat between renters and landlords. Landlords can also delete their own listings.

## How to Run

- No install needed. Download the files and open index.html.
- Login needs the page to run on http://localhost or https, so use the Live Server extension in VS Code or the GitHub Pages link above.
- The map, street names and fonts need internet.

## Built With

- HTML, CSS and JavaScript (no framework)
- Leaflet and OpenStreetMap for the map
- Nominatim (OpenStreetMap) for street addresses
- Google Sign-In (optional)

## Notes

- Rooms, accounts, messages and favorites are saved in the browser with localStorage, so different devices do not see each other's data. A real version needs a backend such as Firebase or Supabase.
- Passwords are hashed in the browser for the demo only, which is not real security.
- To use the app in another area, change the reference point (SCHOOL) at the top of script.js.

Map data © OpenStreetMap contributors.
