import { NextRequest, NextResponse } from "next/server";

const rateLimitMap = new Map<string, { count: number; ts: number }>();
const RATE_LIMIT = 10;
const RATE_WINDOW = 60 * 1000;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

const SYSTEM_PROMPT = `You are a concise AI assistant for Pranav Kaushik's portfolio. Keep answers to 2-4 sentences. Be friendly and professional.
Pranav is a Backend SE at GAP Inc (Jul 2024-now), Hyderabad. VIT Vellore B.Tech IT, CGPA 8.75 (2024).
Skills: Java, Spring Boot, Kafka, PostgreSQL, Redis, Docker, Azure, GCP, GitHub Actions, OAuth2/JWT, Spring AI, Caffeine Cache, Grafana, New Relic, Kubernetes, IBM MQ, RabbitMQ, Cucumber/BDD.
Key wins: 99.9% uptime, 65% effort saved via LLM, 50% DB alert drop, 40% fewer tickets, 90% less manual work, Hackathon 1st place.
Projects: Documentation Generator (github.com/pdk01/Documentation-Generator), VersaAI (github.com/pdk01/VerseAI), Job Finder Agent (github.com/pdk01/job-finder), Merchandise Prediction.
Certs: Microsoft SC-900, Prompt Engineering (Vanderbilt), GS Virtual Experience.
Contact: pranavkaushik001@gmail.com | github.com/pdk01 | linkedin.com/in/pranav-kaushikk
Open to work. 30-day notice (negotiable). Open to any city in India or abroad.`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type GroqMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

function sanitizeMessages(messages: ChatMessage[]): GroqMessage[] {
  return messages
    .filter(
      (message) =>
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    )
    .slice(-10)
    .map((message) => ({
      role: message.role,
      content: message.content.trim(),
    }));
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing GROQ_API_KEY in .env.local." },
        { status: 500 }
      );
    }

    const ip = req.headers.get("x-forwarded-for") ?? "unknown";
    const now = Date.now();
    const entry = rateLimitMap.get(ip);

    if (entry && now - entry.ts < RATE_WINDOW) {
      if (entry.count >= RATE_LIMIT) {
        return NextResponse.json(
          { error: "Too many requests. Please wait a moment." },
          { status: 429 }
        );
      }
      entry.count++;
    } else {
      rateLimitMap.set(ip, { count: 1, ts: now });
    }

    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const chatMessages = sanitizeMessages(messages as ChatMessage[]);

    if (chatMessages.length === 0 || chatMessages.at(-1)?.role !== "user") {
      return NextResponse.json(
        { error: "Chat requests must end with a user message." },
        { status: 400 }
      );
    }

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.4,
        max_tokens: 300,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...chatMessages,
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      const message =
        data?.error?.message || "Groq request failed.";
      throw new Error(message);
    }

    const text = data?.choices?.[0]?.message?.content?.trim();

    if (!text) {
      throw new Error("Groq returned an empty response.");
    }

    return NextResponse.json({ text });
  } catch (err) {
    console.error("Chat API error:", err);
    const message =
      err instanceof Error ? err.message : "Something went wrong.";

    if (message.includes("rate limit") || message.includes("Rate limit")) {
      return NextResponse.json({
        text: "The AI assistant is temporarily busy on Groq. Please wait a few seconds and try again.",
      });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
