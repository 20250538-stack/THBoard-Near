# Acceptance Criteria

## Feature: Search and Filters

**US1:** As a student, I want to filter boarding houses by price, distance, WiFi and bathroom, so that I can find an affordable room near my school.

- **AC1.1:** Given I am on the Find a Room page, when I turn on a filter, then the list and the map show only the rooms that match.
- **AC1.2:** Given no room matches my filters, when the list updates, then I see a message that says no rooms match.

## Feature: Post a Room

**US2:** As a landlord, I want to post my room with its price, location and photo, so that students can find it.

- **AC2.1:** Given I am logged in on the Post a Room page, when I fill in the required fields and submit, then my room is saved and appears on the Find a Room page.
- **AC2.2:** Given I leave a required field empty, when I submit the form, then it is blocked and shows an error message.

## Feature: Room Details

**US3:** As a student, I want to open a room in a pop-up without leaving the page, so that I can check its details and message the landlord.

- **AC3.1:** Given I am on the Find a Room page, when I tap a room, then a pop-up shows its photo, price, distance, WiFi and bathroom.
- **AC3.2:** Given the pop-up is open, when I tap the close button, then it closes and I stay on the Find a Room page.
