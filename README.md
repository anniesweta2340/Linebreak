# Linebreak — Poetry Critique

A dark, literary single-page app that analyses poetry using an LLM and returns scored, structured critique.

## Features

- Overall score out of 10 with animated SVG ring
- Sub-scores: Diction, Flow, Intentionality, Mood
- Paragraph critique, Strengths, To Consider
- Kindred Voices — 3 similar poets with brief explanations
- API key stored in `localStorage` — never hardcoded or committed
- Compatible with OpenAI and any OpenAI-compatible API (OpenRouter, Together AI, etc.)
- Mobile responsive

## Usage

1. Open `index.html` in a browser (or deploy to GitHub Pages / any static host)
2. Click **Settings** and enter your OpenAI API key
3. Paste a poem into the text area and click **ANALYSE**

No build step required — plain HTML, CSS, and JavaScript.

## Deployment (GitHub Pages)

In your repository settings, enable GitHub Pages and set the source to the root of your branch.

## API Key

Your key is stored exclusively in your browser's `localStorage` and is sent only to the API endpoint you configure in Settings. It is never transmitted anywhere else.
