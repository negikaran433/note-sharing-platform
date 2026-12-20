# NOTESY

NOTESY is a student learning platform I built to make sharing study notes easier. Students can create an account, upload their study materials, and explore notes shared by other students. The website organizes materials by subject so users can quickly find resources related to their studies.

## HTML

I used HTML to create the structure of the website. It includes the login and signup forms, dashboard, notes browsing section, upload form, and user profile. I organized these sections so students can move around the website easily. Each section has its own elements that work together with CSS and JavaScript.

## CSS

I used CSS to design the appearance of NOTESY. I added a purple color theme, gradients, rounded cards, and styled buttons to give the website a modern look. CSS also controls the spacing, fonts, layouts, and appearance of forms throughout the application.

I included responsive styling so the website works on different screen sizes. The design also supports dark mode, which changes the colors of the interface and makes it more comfortable to browse at night.

## JavaScript

JavaScript handles the main functionality of NOTESY. It manages login, registration, navigation, file uploads, and searching. When students switch between sections, JavaScript updates the page without requiring a full reload.

The script connects to Supabase to retrieve notes, manage user sessions, and upload study materials. It also updates the dashboard and profile with information about available notes and personal uploads. I used separate functions to keep these features organized and make the code easier to maintain.

## Supabase

I used Supabase for authentication, database operations, and file storage. It allows students to create accounts and helps the website store information about uploaded notes. Study files are stored in Supabase Storage, while their details are saved in the database.

## Project Structure

```text
NOTESY/
├── index.html
├── style.css
├── script.js
└── README.md
```

## Getting Started

Download or clone the repository and open the project folder in VS Code. Configure your Supabase project URL and public key in `script.js`. You will also need the database table and storage bucket described in the script.

You can use the Live Server extension in VS Code to run the website locally.

## Live Demo

[Visit NOTESY](https://negikaran433.github.io/note-sharing-platform/)

## About the Project

I created NOTESY to give students a simple place to share what they learn. My goal was to make study materials easier to find and encourage students to help each other through shared notes.

Building this project also helped me understand how HTML, CSS, JavaScript, and Supabase work together to create an interactive web application.

## Credits

Developed and maintained by Karan Negi, a Bachelor of Computer Applications (BCA) student with a passion for web development and learning new technologies .

Built with HTML, CSS, JavaScript, and Supabase.

GitHub: [Karan Negi](https://github.com/negikaran433)
