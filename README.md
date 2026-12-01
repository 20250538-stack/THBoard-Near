# BoardNear

A small website that helps students find a boarding house near Northern Bukidnon State College in Manolo Fortich.

Finding a room near campus usually means asking around or scrolling through Facebook posts. I wanted one place where you can see the rooms on a map, know how far each one is from the school, and message the landlord without leaving the page.

Live demo: https://20250538-stack.github.io/BoardNear-T/

## What you can do

If you're a student looking for a room:
- See all the rooms on a map, with rings showing 250 m, 500 m and 1 km from campus
- Filter by price, distance, WiFi and private bathroom
- Sort by nearest or cheapest
- Save rooms you like with the heart button
- Open a room to see its photo, price and the walking time to school
- Message the landlord (you need to log in first)

If you're a landlord:
- Post your boarding house with a photo, price and a pin on the map
- The address fills in by itself when you tap the map, and you can still edit it
- Read and reply to students on the Messages page
- Delete your own listings

There is also a light and dark mode, and it works on phones.

## How to run it

There's nothing to install. Download the files and open `index.html`.

One thing to know: login needs the page to run on `http://localhost` or `https`, so if you open the file straight from your folder, login might not work. The easiest fix is the Live Server extension in VS Code (it runs on something like `http://localhost:5500`). The GitHub Pages link above works fine too.

The map, the street names and the fonts need internet.

## Files

```
index.html       home page
find.html        browse rooms and the map
post.html        post a room
login.html       log in, sign up, forgot password
messages.html    chat between students and landlords
style.css        all the styling
script.js        all the JavaScript (every function has a comment)
```

## Built with

- Plain HTML, CSS and JavaScript, no framework
- [Leaflet](https://leafletjs.com/) and OpenStreetMap for the map
- Nominatim (OpenStreetMap) to turn a pin into a street address
- Google Sign-In, which is optional

## Google login (optional)

It's off by default, and normal email and password login works without it. To turn it on, make an OAuth client ID in Google Cloud Console, add your site under "Authorized JavaScript origins", then paste the ID into `CLIENT_ID` near the top of `script.js`.

## Things to keep in mind

This is a school project, not a finished product.

- Everything (rooms, accounts, messages, favorites) is saved in your own browser with localStorage. A student on one phone and a landlord on another computer will not see each other's rooms or messages. A real version would need a backend like Firebase or Supabase.
- Passwords are hashed in the browser, but that is only for the demo and is not real security.
- If you want the school pin to land somewhere else, change `SCHOOL` at the top of `script.js`.

## Ideas for later

- A real database so everyone sees the same listings
- Several photos per room
- Real login handled by a server

Map data © OpenStreetMap contributors.
