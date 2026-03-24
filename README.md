# Pranav Kaushik Portfolio

An interactive developer portfolio built with Next.js, React, TypeScript, and Three.js, featuring a built-in AI assistant powered by Groq.

## Suggested Repository Name

`pranav-kaushik-portfolio`

## Suggested Repository Description

Personal portfolio website for Pranav Kaushik with interactive UI, 3D background effects, project highlights, and a Groq-powered AI assistant.

## Live Highlights

- Interactive single-page portfolio experience
- Built-in AI chat assistant for answering questions about Pranav's skills, projects, and experience
- Animated UI with scroll reveals and dynamic effects
- Three.js powered background visuals
- Responsive layout for desktop and mobile
- API route with request validation and basic rate limiting

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Three.js
- ESLint
- Tailwind CSS tooling
- Groq API

## Project Structure

```text
app/
  api/chat/route.ts     # AI chat API powered by Groq
  layout.tsx            # Root layout
  page.tsx              # Main portfolio page
  globals.css           # Global styles
public/                 # Static assets
global.d.ts             # Global browser typings
```

## AI Assistant

The portfolio includes a chat assistant exposed through:

`POST /api/chat`

It uses:

- Groq Chat Completions API
- `llama-3.3-70b-versatile`
- Server-side prompt grounding with Pranav's profile information
- Basic in-memory rate limiting

## Environment Variables

Create a `.env.local` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key_here
```

## Getting Started

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Available Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## Production Build

To create a production build:

```bash
npm run build
```

To start the production server:

```bash
npm run start
```

## Use Cases

- Personal branding and portfolio showcase
- Recruiter-friendly technical profile site
- Interactive resume alternative
- AI-assisted developer portfolio experience

## Future Improvements

- Resume download analytics
- Contact form backend integration
- Persistent conversation history
- Better mobile chat UX
- Theme refinement and content CMS support

## License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) file for details.

## Author

Pranav Kaushik

- Email: `pranavkaushik001@gmail.com`
- GitHub: [pdk01](https://github.com/pdk01)
- LinkedIn: [pranav-kaushikk](https://www.linkedin.com/in/pranav-kaushikk/)
