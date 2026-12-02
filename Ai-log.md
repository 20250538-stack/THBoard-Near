# AI Log

---

## Entry 1: Nov. 25, 2026

**User story:** Find a room near the school (home page and Find a Room page)

- **What I asked:** I asked the AI to help me build the Find a Room page with a map of the school, rooms shown as pins, and filters for price, distance, WiFi and private bathroom.
- **What the AI suggested:** Use Leaflet with OpenStreetMap for the map, draw rings at 250 m, 500 m and 1 km around the school, and compute the distance of each room with the haversine formula. Filters are chips that turn on and off, and the list and the pins redraw together every time.
- **What I changed or rejected, and why:** I kept the school as one fixed reference point (`SCHOOL`) at the top of `script.js`, so the app can be moved to another area by changing only two numbers. I also asked for Filipino comments in the code so I can explain every function in my own words.
- **How I tested it:** I turned each filter on and off and checked that the "x of y rooms" count and the pins changed together. I also sorted by nearest and by lowest price.
- **What I learned:** One `render()` function that redraws the list and the map after every change is simpler than updating each part by hand. I also learned that the distance in the badge is a straight line, not the real walking route.

---

## Entry 2: Nov. 30, 2026

**User story:** Landlord posts a room, and login before posting

- **What I asked:** I asked how a landlord can post a room by tapping the map, and how to add login and sign up without a backend.
- **What the AI suggested:** A map picker with a draggable pin that fills the address using Nominatim, a photo that is resized in a canvas before saving, and accounts saved in `localStorage` with a salted SHA-256 password hash. Google Sign-In is optional.
- **What I changed or rejected, and why:** I kept the address box editable, because the street name from the map is sometimes wrong and the landlord should be able to fix it. I accepted the local login only as a demo, since passwords and accounts stay in one browser and this is not real security.
- **How I tested it:** I signed up, logged out, and logged in again. I tried a wrong password, an empty form and a short password to see the error messages. I posted a room with and without a photo and checked that it appeared on the Find page.
- **What I learned:** `localStorage` has a size limit, so photos must be shrunk first, and `saveRooms()` must check if saving worked. I also learned that the `?next=` link must only allow my own pages, or someone can redirect users to another site.

---

## Entry 3: Dec. 2, 2026

**User story:** Message the landlord, and a full review of all files

- **What I asked:** I uploaded all my HTML files, `style.css`, `script.js` and `README.md`, and asked the AI to study everything before I make any changes.
- **What the AI suggested:** It explained how all pages share one `script.js`, then listed problems: the unread count in the header counts the old `msgs` list instead of `chats`, the home page says "No account needed" but messaging needs login, the README says delete is on the Messages page but it is on the Find page, some old CSS is no longer used, and there are no sample rooms for the demo.
- **What I changed or rejected, and why:** I decided to fix the mismatches first, because they are small and a teacher reading the README would see them. The sample rooms for the demo can wait until the bugs are fixed.
- **How I tested it:** I opened each page and compared what the text says with what the buttons really do. Next I will send a message from a renter account and check the Messages count of the landlord.
- **What I learned:** Messages are saved only in one browser, so a renter and a landlord on different devices cannot see each other's chat. A real version needs a backend such as Firebase or Supabase.
