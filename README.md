# Kpako

**Raw, real Naija comedy.**

Kpako is a comedy-only streaming web app for Nigerian content. Watch comedy movies and stand-up, scroll short comedy reels, and follow your favourite creators, all in one place.

**Live site:** [https://kpako.netlify.app]

> **Why "Kpako"?** It is Nigerian Pidgin and street slang for things that are tough, raw and streetwise. It has no single dictionary meaning, so for this brand it stands for raw, authentic Nigerian comedy.

---

## What you can do

- **Sign up and sign in** with checked forms
- **Watch** movies with real YouTube controls, likes, saves, comments and an Up Next list
- **Scroll Reels**, short vertical comedy clips with like, comment, share and follow
- **Follow creators** and see their latest videos
- **Search** for movies, reels and creators
- **Manage your profile**, upload a video, and see saved and liked videos

## Built with

- HTML, CSS and JavaScript only. No frameworks and no backend.
- YouTube Data API v3 for videos, reels and creators.
- Browser `localStorage` for accounts, saved videos, follows, likes and comments.
- Fonts: Fraunces (headings) and Outfit (body text).

## Run it on your computer

1. Open the project folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `HTML/sign in.html` and choose **Open with Live Server**.
4. Create an account, then sign in.

## YouTube API key

Add your own key in `Javascript/config.js` (`apiKey`). In the Google Cloud console, restrict it to the **YouTube Data API v3** and to the websites you use (`localhost` and your live site address).

---

## Project structure

```
HTML/         one page for each screen
Styles/       one CSS file per page, plus shared.css
Javascript/   one JS file per page, plus shared files
images/       logo, hero image and sign in / sign up pictures
```

## Author

Built by Adaobi Onyenaucheya for Team Tranzakt's Built Sprint project.