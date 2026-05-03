# Employee & Project Dashboard

Vanilla JavaScript dashboard for managing employees, projects, assignments, vacation availability, and monthly planning snapshots.

## Features

- Monthly snapshot storage in `localStorage` under the `monthlyData` key
- Independent employee and project data for each month
- Projects and employees views with sorting, filtering, inline editing, and financial calculations
- Assignment creation, editing, unassignment confirmation, and project/employee detail popups
- Vacation calendar with working day calculations and formatted vacation ranges
- Seed data workflow for copying a month into the current period while clearing vacations

## Tech Stack

- HTML
- CSS
- Vanilla JavaScript
- `localStorage` for persistence

## Run

Open [index.html](/Users/beysenbay.daniyal/Documents/New project/index.html) in a browser, or serve the folder with any static file server.

## Notes

- If `localStorage` is empty, the app initializes sample data automatically.
- The app is self-contained and suitable for static hosting such as GitHub Pages.
