"use client";
import type { CSSProperties, ReactNode } from "react";
import { useState, useEffect, useRef } from "react";
import * as THREE from "three";

const ACCENT = "#6c63ff";
const GREEN = "#43e97b";
const TYPING_PHRASES = [
  "distributed systems.",
  "event-driven microservices.",
  "high-scale Java APIs.",
  "LLM-powered backends.",
  "resilient Spring Boot services.",
];

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  localOnly?: boolean;
};

type GithubStats = {
  followers: number;
  repos: number;
  stars: number;
};

function useReveal(threshold = 0.08) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, vis] as const;
}

function Reveal({ children, style, delay = 0 }: { children: ReactNode; style?: CSSProperties; delay?: number }) {
  const [ref, vis] = useReveal();
  return (
    <div ref={ref} style={{ opacity: vis ? 1 : 0, transform: vis ? "translateY(0)" : "translateY(32px)", transition: `opacity 0.7s ease ${delay}s, transform 0.7s ease ${delay}s`, ...style }}>
      {children}
    </div>
  );
}

function TypingText({ color }: { color: string }) {
  const [text, setText] = useState("");
  const [idx, setIdx] = useState(0);
  const [del, setDel] = useState(false);
  useEffect(() => {
    const phrase = TYPING_PHRASES[idx];
    const t = setTimeout(() => {
      if (!del) {
        const next = phrase.slice(0, text.length + 1);
        setText(next);
        if (next === phrase) setTimeout(() => setDel(true), 1600);
      } else {
        const next = phrase.slice(0, text.length - 1);
        setText(next);
        if (next === "") { setDel(false); setIdx(i => (i + 1) % TYPING_PHRASES.length); }
      }
    }, del ? 38 : 72);
    return () => clearTimeout(t);
  }, [text, del, idx]);
  return (
    <p style={{ fontSize: "1.05rem", color: "#8888aa", minHeight: "1.6em" }}>
      I build{" "}
      <span style={{ color, fontFamily: "monospace", fontWeight: 500 }}>{text}</span>
      <span style={{ display: "inline-block", width: "2px", height: "1em", background: color, marginLeft: "2px", verticalAlign: "middle", animation: "blink 1s infinite" }} />
    </p>
  );
}

export default function Portfolio() {
  const [theme, setTheme] = useState("dark");
  const [chatOpen, setChatOpen] = useState(false);
  const [msgs, setMsgs] = useState([{ role: "assistant", content: "Hey! 👋 I'm Pranav's AI assistant. Ask me anything about his skills, projects, or experience!" }]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [visitors, setVisitors] = useState<number | null>(null);
  const [ghStats, setGhStats] = useState<{ followers: number; repos: number; stars: number } | null>(null);
  const [skillsVis, setSkillsVis] = useState(false);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [formStatus, setFormStatus] = useState<"sending" | "sent" | null>(null);
  const [copied, setCopied] = useState(false);
  const [backTop, setBackTop] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skillsRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const C = theme === "dark"
    ? { bg: "#0a0a0f", card: "#1a1a26", border: "#2a2a3d", accent: ACCENT, text: "#e8e8f0", muted: "#8888aa", tag: "#1f1f30", nav: "rgba(10,10,15,0.88)" }
    : { bg: "#f4f4fa", card: "#ffffff", border: "#ddddf0", accent: "#5b52e8", text: "#1a1a2e", muted: "#666688", tag: "#ededfa", nav: "rgba(244,244,250,0.9)" };

  // Three.js
  useEffect(() => {
    if (!canvasRef.current) return;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000);
    cam.position.z = 6;
    const renderer = new THREE.WebGLRenderer({ canvas: canvasRef.current, alpha: true, antialias: true });
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const N = 1200, pos = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) pos[i] = (Math.random() - 0.5) * 28;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0x6c63ff, size: 0.055, transparent: true, opacity: 0.5 });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    let raf: number;
    const tick = () => { raf = requestAnimationFrame(tick); pts.rotation.y += 0.0004; pts.rotation.x += 0.00015; renderer.render(scene, cam); };
    tick();
    const onResize = () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); renderer.dispose(); };
  }, []);

  // Visitor counter
  useEffect(() => {
    (async () => {
      try {
        let n = 0;
        try { const r = await window.storage.get("pdk_v2_visitors", true); n = parseInt(r?.value ?? "0", 10) || 0; } catch (e) { }
        n++;
        await window.storage.set("pdk_v2_visitors", String(n), true);
        setVisitors(n);
      } catch (e) { setVisitors(null); }
    })();
  }, []);

  // GitHub stats
  useEffect(() => {
    (async () => {
      try {
        const uRes = await fetch("https://api.github.com/users/pdk01");
        const u = await uRes.json();
        const rRes = await fetch("https://api.github.com/users/pdk01/repos?per_page=100");
        const repos = await rRes.json();
        const stars = Array.isArray(repos) ? repos.reduce((a, r) => a + (r.stargazers_count || 0), 0) : 0;
        setGhStats({ followers: u.followers || 0, repos: u.public_repos || 0, stars });
      } catch (e) { }
    })();
  }, []);

  // Skills observer
  useEffect(() => {
    if (!skillsRef.current) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSkillsVis(true); }, { threshold: 0.2 });
    obs.observe(skillsRef.current);
    return () => obs.disconnect();
  }, []);

  // Scroll
  useEffect(() => {
    const fn = () => setBackTop(scrollY > 380);
    window.addEventListener("scroll", fn);
    return () => window.removeEventListener("scroll", fn);
  }, []);

  // Chat scroll
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [msgs]);

  const sendChat = async () => {
    if (!input.trim() || chatLoading) return;
    const txt = input.trim(); setInput("");
    const next = [...msgs, { role: "user", content: txt }];
    setMsgs(next); setChatLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(m => ({ role: m.role, content: m.content })) })
      });
      const d = await res.json();
      if (!res.ok || d.error) throw new Error(d.error || "Unable to reach the chat API.");
      setMsgs(p => [...p, { role: "assistant", content: d.text || "Sorry, couldn't get a response!" }]);
    } catch (e) { setMsgs(p => [...p, { role: "assistant", content: "Connection issue — please try again!" }]); }
    setChatLoading(false);
  };

  const copyEmail = () => { navigator.clipboard.writeText("pranavkaushik001@gmail.com"); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const submitForm = () => {
    if (!form.name || !form.email || !form.message) return;
    setFormStatus("sending");
    setTimeout(() => { setFormStatus("sent"); setForm({ name: "", email: "", message: "" }); setTimeout(() => setFormStatus(null), 3000); }, 1400);
  };

  const skills = [
    { name: "Java 21 / Spring Boot", pct: 92, color: "#6c63ff" },
    { name: "Apache Kafka", pct: 80, color: "#a78bfa" },
    { name: "System Design / HLD", pct: 78, color: "#43e97b" },
    { name: "Azure / GCP / Docker", pct: 74, color: "#f093fb" },
    { name: "PostgreSQL / MySQL", pct: 82, color: "#4facfe" },
    { name: "CI/CD / GitHub Actions", pct: 76, color: "#ff6b6b" },
  ];

  const projects = [
    { id: "docgen", icon: "📄", name: "Documentation Generator", stack: "Java · GitHub API · Automation", featured: true, front: "Auto-generates clean, structured documentation from any public GitHub repository — eliminating the most neglected step in software development.", back: "Parses codebases and produces navigable, structured docs without manual input. Saves engineering hours and enforces documentation standards team-wide.", link: "https://github.com/pdk01/Documentation-Generator", stats: ["Dev Tooling", "Automation"] },
    { id: "merch", icon: "🏷️", name: "Merchandise Hierarchy Prediction", stack: "Java · Kafka · PostgreSQL · LLMs", front: "LLM-based service mapping product attributes to standardized taxonomies via a Kafka-driven inference pipeline.", back: "-65% manual categorization effort, +40% onboarding speed. 99.9% processing success rate with retry logic and PostgreSQL persistence.", stats: ["-65% effort", "99.9% success"] },
    { id: "versaai", icon: "🤖", name: "VersaAI – AI SaaS Platform", stack: "Spring AI · ReactJS · OpenAI · MySQL", front: "Multi-modal AI engine for real-time image generation and recipe recommendations with personalized, low-latency content.", back: "MySQL-backed conversation history for LLM context management. +40% user engagement, -25% API token costs.", link: "https://github.com/pdk01/VerseAI", stats: ["+40% engagement", "-25% tokens"] },
    { id: "jobfinder", icon: "🔍", name: "Job Finder Agent", stack: "Java · LLM · GitHub Actions", front: "LLM-assisted job radar that collects fresh roles, enriches them with AI insights, finds recruiter contacts, and auto-deploys a site.", back: "Fully automated: scrapes jobs → LLM enrichment → recruiter discovery → GitHub Actions CI/CD → GitHub Pages. Zero manual steps.", link: "https://github.com/pdk01/job-finder", stats: ["Fully Automated", "LLM-Powered"] },
  ];

  const impactItems = [
    { num: "99.9%", label: "System availability" },
    { num: "65%", label: "Manual effort saved via LLM" },
    { num: "50%", label: "DB latency alert drop" },
    { num: "40%", label: "Fewer support tickets" },
    { num: "90%", label: "Less manual troubleshooting" },
    { num: "🏆 1st", label: "GAP Inc. Hackathon" },
  ];

  const ghStatItems = [
    { icon: "🐙", label: "Public Repos", val: ghStats ? ghStats.repos : "..." },
    { icon: "⭐", label: "Total Stars", val: ghStats ? ghStats.stars : "..." },
    { icon: "👥", label: "Followers", val: ghStats ? ghStats.followers : "..." },
    { icon: "☕", label: "Primary Lang", val: "Java" },
  ];

  const expItems = [
    { title: "Enterprise System Modernization", desc: "Migrated to Java 21 + Spring Boot 3.x; optimized Kafka producers — sustained 99.9% system availability." },
    { title: "High-Scale API Infrastructure", desc: "Zero-downtime Apigee → CDP migration with OAuth2/JWT — eliminated 100% of deployment-related outages." },
    { title: "Distributed Systems Reliability", desc: "Quartz distributed scheduler, refined SQL & thread pools — cut high-latency DB alerts by 50%." },
    { title: "Performance Engineering", desc: "Custom Caffeine caching layer with adaptive TTL — stabilized partner integrations, -40% support tickets." },
    { title: "Security Automation", desc: "GitHub Actions for TLS/SSL renewals + Azure Key Vault secret rotations — 100% policy compliance." },
    { title: "Business Flow Transformation", desc: "Re-engineered Celigo integrations with retry + validation logic — cut manual troubleshooting by 90%." },
  ];

  const awardItems = [
    { icon: "🏆", title: "GAP Applause Award — 1st Place, Internal Hackathon", desc: "Java/Spring Boot cart API with item management and guest-to-user cart merge. Top spot among all teams." },
    { icon: "🛡️", title: "Microsoft SC-900 — Security, Compliance & Identity", desc: "Certified in cloud security, identity management, and compliance principles." },
    { icon: "🤖", title: "Prompt Engineering — Vanderbilt University", desc: "Formal certification in LLM application design and prompt engineering techniques." },
    { icon: "📈", title: "Goldman Sachs Software Engineering Virtual Experience", desc: "Security, cryptography, and engineering best practices program." },
    { icon: "🤝", title: "CSR & Volunteering Lead — GAP Inc.", desc: "Chaired cross-team cultural events and community-care initiatives at Hyderabad office." },
  ];

  const contactLinks = [
    { icon: "📱", label: "+91 96544 99618", href: "tel:+919654499618" },
    { icon: "📄", label: "View Resume", href: "https://tinyurl.com/pranavkaushik" },
    { icon: "💼", label: "LinkedIn", href: "https://www.linkedin.com/in/pranav-kaushikk/" },
    { icon: "🐙", label: "GitHub · pdk01", href: "https://github.com/pdk01" },
  ];

  const quickQs = ["What are his main skills?", "Tell me about his projects", "Is he open to work?", "What's his notice period?"];

  const mkTag = (txt: string, highlight?: boolean) => (
    <span key={txt} style={{ background: highlight ? "rgba(108,99,255,0.12)" : C.tag, border: `1px solid ${highlight ? "rgba(108,99,255,0.3)" : C.border}`, padding: "2px 10px", borderRadius: "100px", fontSize: "0.7rem", color: highlight ? C.accent : C.muted, fontFamily: "monospace" }}>{txt}</span>
  );
  const mkCard = (extra?: CSSProperties): CSSProperties => ({ background: C.card, border: `1px solid ${C.border}`, borderRadius: "14px", padding: "1.5rem", transition: "all 0.2s", ...extra });
  const mkInp = { background: C.tag, border: `1px solid ${C.border}`, borderRadius: "8px", padding: "10px 14px", color: C.text, fontSize: "0.87rem", width: "100%", outline: "none", fontFamily: "inherit" };
  const sectionLabel = { fontFamily: "monospace", fontSize: "0.74rem", color: C.accent, letterSpacing: "2px", textTransform: "uppercase", marginBottom: "0.4rem" };
  const sectionTitle = { fontSize: "clamp(1.5rem,2.5vw,2rem)", fontWeight: 700, marginBottom: "2rem" };

  return (
    <div style={{ background: C.bg, color: C.text, fontFamily: "'Inter', 'Segoe UI', sans-serif", minHeight: "100vh", transition: "background 0.3s, color 0.3s" }}>
      <style>{`
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.3}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:#6c63ff44;border-radius:3px}
        .hc:hover{border-color:#6c63ff !important;transform:translateY(-2px)}
        .flip-inner{transition:transform 0.65s cubic-bezier(.4,0,.2,1);transform-style:preserve-3d;position:relative;height:100%}
        .flip-inner.on{transform:rotateY(180deg)}
        .face{backface-visibility:hidden;-webkit-backface-visibility:hidden}
        .face-back{position:absolute;top:0;left:0;right:0;bottom:0;transform:rotateY(180deg)}
        .bar-fill{height:100%;border-radius:100px;transition:width 1.3s cubic-bezier(.4,0,.2,1)}
        .chat-u{background:#6c63ff;color:#fff;border-radius:14px 14px 4px 14px;padding:9px 13px;font-size:0.83rem;max-width:82%;align-self:flex-end;line-height:1.5}
        .chat-a{border-radius:14px 14px 14px 4px;padding:9px 13px;font-size:0.83rem;max-width:82%;align-self:flex-start;line-height:1.5}
      `}</style>

      <canvas ref={canvasRef} style={{ position: "fixed", top: 0, left: 0, zIndex: 0, pointerEvents: "none", opacity: 0.42 }} />

      {/* NAV */}
      <nav style={{ position: "fixed", top: 0, width: "100%", zIndex: 100, background: C.nav, backdropFilter: "blur(14px)", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 5%", height: "60px" }}>
        <span style={{ fontFamily: "monospace", color: C.accent, fontWeight: 700, fontSize: "0.95rem" }}>pranav.kaushik()</span>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} style={{ background: C.tag, border: `1px solid ${C.border}`, borderRadius: "8px", width: "36px", height: "36px", cursor: "pointer", color: C.text, fontSize: "1rem", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {theme === "dark" ? "☀️" : "🌙"}
          </button>
          <button onClick={() => setChatOpen(o => !o)} style={{ background: chatOpen ? C.tag : C.accent, border: chatOpen ? `1px solid ${C.border}` : "none", borderRadius: "8px", padding: "8px 16px", cursor: "pointer", color: chatOpen ? C.text : "#fff", fontSize: "0.82rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px", transition: "all 0.2s" }}>
            💬 Ask AI
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "80px 6% 60px", position: "relative", zIndex: 1 }}>
        <div style={{ maxWidth: "760px", animation: "fadeUp 0.85s ease both" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: C.tag, border: `1px solid ${C.border}`, padding: "6px 14px", borderRadius: "100px", fontSize: "0.76rem", color: C.accent, fontFamily: "monospace", marginBottom: "1.5rem" }}>
            <span style={{ width: "8px", height: "8px", background: GREEN, borderRadius: "50%", display: "inline-block", animation: "pulse 2s infinite" }} />
            Open to new opportunities
          </div>
          <h1 style={{ fontSize: "clamp(2.2rem,5vw,3.7rem)", fontWeight: 800, lineHeight: 1.1, marginBottom: "1rem" }}>
            Hi, I&apos;m{" "}
            <span style={{ background: "linear-gradient(135deg,#6c63ff,#a78bfa)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Pranav Kaushik</span>{" "}👋
          </h1>
          <TypingText color={C.accent} />
          <p style={{ color: C.muted, fontSize: "0.92rem", margin: "0.6rem 0 2rem", maxWidth: "540px" }}>Backend Software Engineer · GAP Inc. · Hyderabad · Open to relocation anywhere</p>
          <div style={{ display: "flex", gap: "0.9rem", flexWrap: "wrap" }}>
            <a href="https://tinyurl.com/pranavkaushik" target="_blank" style={{ padding: "12px 22px", background: "linear-gradient(135deg,#43e97b,#20bf6b)", color: "#0a0a0f", borderRadius: "10px", textDecoration: "none", fontWeight: 700, fontSize: "0.88rem", display: "inline-flex", alignItems: "center", gap: "6px" }}>⬇️ Download Resume</a>
            <a href="https://www.linkedin.com/in/pranav-kaushikk/" target="_blank" style={{ padding: "12px 22px", background: "transparent", color: C.text, border: `1px solid ${C.border}`, borderRadius: "10px", textDecoration: "none", fontWeight: 600, fontSize: "0.88rem" }}>💼 LinkedIn</a>
            <a href="https://github.com/pdk01" target="_blank" style={{ padding: "12px 22px", background: "transparent", color: C.text, border: `1px solid ${C.border}`, borderRadius: "10px", textDecoration: "none", fontWeight: 600, fontSize: "0.88rem" }}>🐙 GitHub</a>
          </div>
        </div>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* IMPACT */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>By the numbers</p></Reveal>
        <Reveal delay={0.05}><h2 style={sectionTitle}>Impact at a Glance</h2></Reveal>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(155px,1fr))", gap: "1rem" }}>
          {impactItems.map((item, i) => (
            <Reveal key={item.label} delay={i * 0.06}>
              <div className="hc" style={{ ...mkCard(), textAlign: "center", cursor: "default" }}>
                <div style={{ fontSize: "1.75rem", fontWeight: 800, background: "linear-gradient(135deg,#ff6b6b,#ffa0a0)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{item.num}</div>
                <div style={{ fontSize: "0.76rem", color: C.muted, marginTop: "0.3rem" }}>{item.label}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* SKILLS */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Tech Stack</p></Reveal>
        <Reveal delay={0.05}><h2 style={{ ...sectionTitle, marginBottom: "0.5rem" }}>Skills & Technologies</h2></Reveal>
        <Reveal delay={0.1}><p style={{ color: C.muted, fontSize: "0.9rem", marginBottom: "2.5rem", maxWidth: "520px" }}>Full-spectrum backend engineering — from systems design to security and observability.</p></Reveal>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "1rem" }}>
          {[
            { icon: "☕", name: "Languages", tags: ["Java", "Python", "C++", "JavaScript", "SQL", "HTML/CSS"] },
            { icon: "🍃", name: "Frameworks & Backend", tags: ["Spring Boot", "Spring Framework", "Spring Security", "Spring MVC", "Spring AI", "Hibernate", "JPA", "Multithreading", "Concurrency"] },
            { icon: "🏗️", name: "Architecture & Design", tags: ["Microservices", "System Design", "High Level Design", "Low Level Design", "SOLID Principles", "Design Patterns", "OOP", "Distributed Systems", "Event-Driven Architecture", "High Availability", "Fault Tolerance", "Scalability"] },
            { icon: "📨", name: "Messaging & Scheduling", tags: ["Apache Kafka", "IBM MQ", "RabbitMQ", "Quartz Scheduler", "Distributed Scheduling"] },
            { icon: "🔐", name: "Security & Identity", tags: ["OAuth2", "JWT", "TLS/SSL", "Web Application Security", "Azure Key Vault", "Apigee", "API Gateway"] },
            { icon: "🗄️", name: "Data & Caching", tags: ["PostgreSQL", "MySQL", "Redis", "Cosmos DB", "Caffeine Cache"] },
            { icon: "☁️", name: "Cloud & DevOps", tags: ["Azure", "GCP", "Docker", "Kubernetes", "GitHub Actions", "Jenkins", "CI/CD", "Linux"] },
            { icon: "🤖", name: "AI & LLMs", tags: ["Spring AI", "Large Language Models", "Generative AI", "AI/ML Integration", "Prompt Engineering", "OpenAI API", "AI-Powered Applications"] },
            { icon: "📊", name: "Observability & Testing", tags: ["Grafana", "New Relic", "Monitoring", "JUnit", "Mockito", "Cucumber", "BDD", "Integration Testing", "Test Automation"] },
          ].map(function (group, i) {
            return (
              <Reveal key={group.name} delay={i * 0.07}>
                <div className="hc" style={{ ...mkCard() }}>
                  <div style={{ fontSize: "1.4rem", marginBottom: "0.5rem" }}>{group.icon}</div>
                  <div style={{ fontWeight: 600, fontSize: "0.88rem", marginBottom: "0.7rem" }}>{group.name}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                    {group.tags.map(function (t) { return mkTag(t); })}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* EXPERIENCE */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Work History</p></Reveal>
        <Reveal delay={0.05}><h2 style={sectionTitle}>Experience</h2></Reveal>
        <Reveal delay={0.1}>
          <div style={{ ...mkCard(), position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "3px", background: "linear-gradient(180deg,#6c63ff,#a78bfa)", borderRadius: "0 2px 2px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.2rem" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>Software Engineer</div>
                <div style={{ color: C.accent, fontWeight: 600, fontSize: "0.88rem", marginTop: "2px" }}>GAP Inc. · Hyderabad, India</div>
              </div>
              <span style={{ background: C.tag, border: `1px solid ${C.border}`, padding: "4px 12px", borderRadius: "100px", fontSize: "0.72rem", color: C.muted, fontFamily: "monospace", alignSelf: "flex-start" }}>Jul 2024 – Present</span>
            </div>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.65rem" }}>
              {expItems.map(function (item) {
                return (
                  <li key={item.title} style={{ fontSize: "0.875rem", color: C.muted, paddingLeft: "1.2rem", position: "relative" }}>
                    <span style={{ position: "absolute", left: 0, color: C.accent }}>▸</span>
                    <strong style={{ color: C.text }}>{item.title}: </strong>{item.desc}
                  </li>
                );
              })}
            </ul>
          </div>
        </Reveal>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* EDUCATION */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Academic Background</p></Reveal>
        <Reveal delay={0.05}><h2 style={sectionTitle}>Education</h2></Reveal>
        <Reveal delay={0.1}>
          <div className="hc" style={{ ...mkCard(), display: "flex", gap: "1.5rem", alignItems: "flex-start", flexWrap: "wrap" }}>
            <span style={{ fontSize: "2.4rem" }}>🎓</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>B.Tech — Information Technology</div>
              <div style={{ color: C.accent, fontWeight: 600, fontSize: "0.88rem", margin: "4px 0 10px" }}>Vellore Institute of Technology (VIT), Vellore</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginBottom: "0.9rem" }}>
                {mkTag("Aug 2020 – Aug 2024", false)}
                {mkTag("CGPA: 8.75 / 10", true)}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {["Data Structures & Algorithms", "OOP", "DBMS", "Operating Systems", "Computer Networks", "System Design"].map(t => mkTag(t))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* PROJECTS — FLIP CARDS */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Projects</p></Reveal>
        <Reveal delay={0.05}><h2 style={{ ...sectionTitle, marginBottom: "0.4rem" }}>What I&apos;ve Built</h2></Reveal>
        <Reveal delay={0.1}><p style={{ color: C.muted, fontSize: "0.9rem", marginBottom: "2.5rem" }}>Click any card to flip and see details ↻</p></Reveal>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(270px,1fr))", gap: "1.2rem" }}>
          {projects.map(function (p, i) {
            return (
              <Reveal key={p.id} delay={i * 0.08}>
                <div onClick={() => setFlipped(f => ({ ...f, [p.id]: !f[p.id] }))} style={{ cursor: "pointer", perspective: "1000px", minHeight: "250px" }}>
                  <div className={"flip-inner" + (flipped[p.id] ? " on" : "")}>
                    <div className="face" style={{ background: p.featured ? "linear-gradient(135deg,rgba(108,99,255,0.1)," + C.card + ")" : C.card, border: `1px solid ${p.featured ? "rgba(108,99,255,0.4)" : C.border}`, borderRadius: "16px", padding: "1.6rem", height: "100%", minHeight: "250px", display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "1.8rem" }}>{p.icon}</span>
                        {p.featured && <span style={{ fontSize: "0.67rem", background: "rgba(108,99,255,0.15)", border: "1px solid rgba(108,99,255,0.3)", color: C.accent, padding: "2px 10px", borderRadius: "100px", fontFamily: "monospace" }}>Featured</span>}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: "0.98rem" }}>{p.name}</div>
                      <div style={{ fontSize: "0.72rem", color: C.accent, fontFamily: "monospace", opacity: 0.85 }}>{p.stack}</div>
                      <div style={{ fontSize: "0.84rem", color: C.muted, flex: 1, lineHeight: 1.6 }}>{p.front}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                        {p.stats && p.stats.map(function (s) {
                          return <span key={s} style={{ background: "rgba(67,233,123,0.08)", border: "1px solid rgba(67,233,123,0.25)", color: GREEN, padding: "2px 9px", borderRadius: "100px", fontSize: "0.68rem", fontWeight: 600 }}>{s}</span>;
                        })}
                      </div>
                      <div style={{ fontSize: "0.68rem", color: C.muted, textAlign: "right" }}>tap to flip ↻</div>
                    </div>
                    <div className="face face-back" style={{ background: "linear-gradient(135deg,rgba(108,99,255,0.14)," + C.card + ")", border: "1px solid rgba(108,99,255,0.45)", borderRadius: "16px", padding: "1.6rem", minHeight: "250px", display: "flex", flexDirection: "column", gap: "0.8rem", justifyContent: "center" }}>
                      <div style={{ fontWeight: 700, fontSize: "1rem", color: C.accent }}>{p.name}</div>
                      <div style={{ fontSize: "0.87rem", color: C.text, lineHeight: 1.7 }}>{p.back}</div>
                      {p.link && <a href={p.link} target="_blank" onClick={function (e) { e.stopPropagation(); }} style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: C.accent, textDecoration: "none", fontSize: "0.8rem", fontWeight: 600, border: "1px solid rgba(108,99,255,0.35)", padding: "7px 14px", borderRadius: "8px", alignSelf: "flex-start", marginTop: "auto" }}>↗ View on GitHub</a>}
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>


      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* RECOMMENDATION */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Recommendation</p></Reveal>
        <Reveal delay={0.05}><h2 style={sectionTitle}>Voices That Matter</h2></Reveal>
        <Reveal delay={0.1}>
          <div style={{ background: "linear-gradient(135deg,rgba(108,99,255,0.08),rgba(167,139,250,0.03))", border: "1px solid rgba(108,99,255,0.25)", borderRadius: "18px", padding: "2rem 2.4rem", display: "flex", gap: "2rem", alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ fontSize: "4rem", color: C.accent, opacity: 0.2, fontFamily: "Georgia,serif", lineHeight: 1, flexShrink: 0 }}>&quot;</div>
            <div style={{ flex: 1, minWidth: "220px" }}>
              <p style={{ fontSize: "1rem", color: C.text, fontStyle: "italic", lineHeight: 1.8, marginBottom: "1.2rem" }}>
                Pranav is a <strong>motivated, capable engineer with a strong work ethic</strong> — he took ownership of his deliverables, was always keen to understand the <em>why</em> behind the functionality, and his ability to learn quickly made him a <strong>dependable and valuable contributor</strong>. I'd happily recommend him for any software engineering role.
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: "0.9rem", flexWrap: "wrap" }}>
                <div style={{ width: "42px", height: "42px", borderRadius: "50%", background: "linear-gradient(135deg,#6c63ff,#a78bfa)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "#fff", fontSize: "0.88rem", flexShrink: 0 }}>VC</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>Vishnu Chada</div>
                  <div style={{ fontSize: "0.76rem", color: C.muted }}>Senior Manager, Software Engineering · GAP Inc.</div>
                </div>
                <a href="https://www.linkedin.com/in/pranav-kaushikk/" target="_blank" style={{ marginLeft: "auto", fontSize: "0.7rem", color: C.accent, textDecoration: "none", border: "1px solid rgba(108,99,255,0.3)", padding: "3px 10px", borderRadius: "100px", fontFamily: "monospace", whiteSpace: "nowrap" }}>LinkedIn ↗</a>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* ACHIEVEMENTS */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Recognition</p></Reveal>
        <Reveal delay={0.05}><h2 style={sectionTitle}>Achievements</h2></Reveal>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          {awardItems.map(function (item, i) {
            return (
              <Reveal key={item.title} delay={i * 0.07}>
                <div className="hc" style={{ ...mkCard(), display: "flex", gap: "1rem", alignItems: "flex-start" }}>
                  <span style={{ fontSize: "1.4rem", flexShrink: 0 }}>{item.icon}</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.9rem", marginBottom: "0.2rem" }}>{item.title}</div>
                    <div style={{ fontSize: "0.79rem", color: C.muted }}>{item.desc}</div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      <div style={{ height: "1px", background: C.border, maxWidth: "1100px", margin: "0 auto" }} />

      {/* CONTACT */}
      <section style={{ padding: "80px 6%", maxWidth: "1100px", margin: "0 auto" }}>
        <Reveal><p style={sectionLabel}>Let&apos;s connect</p></Reveal>
        <Reveal delay={0.05}><h2 style={sectionTitle}>Get in Touch</h2></Reveal>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(270px,1fr))", gap: "1.5rem" }}>
          <Reveal delay={0.1}>
            <div>
              <p style={{ color: C.muted, fontSize: "0.9rem", marginBottom: "1.5rem" }}>Actively looking for backend engineering roles. 30-day notice period. Open to any location in India or abroad.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <a href="mailto:pranavkaushik001@gmail.com" style={{ display: "flex", alignItems: "center", gap: "10px", color: C.text, textDecoration: "none", fontSize: "0.87rem" }}>
                    <span style={{ width: "34px", height: "34px", background: C.tag, border: `1px solid ${C.border}`, borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>📧</span>
                    pranavkaushik001@gmail.com
                  </a>
                  <button onClick={copyEmail} style={{ background: copied ? "rgba(67,233,123,0.1)" : C.tag, border: `1px solid ${copied ? "rgba(67,233,123,0.4)" : C.border}`, borderRadius: "6px", padding: "3px 9px", cursor: "pointer", color: copied ? GREEN : C.muted, fontSize: "0.69rem", fontFamily: "monospace", transition: "all 0.2s", flexShrink: 0 }}>
                    {copied ? "✓ copied" : "copy"}
                  </button>
                </div>
                {contactLinks.map(function (lnk) {
                  return (
                    <a key={lnk.label} href={lnk.href} target="_blank" style={{ display: "flex", alignItems: "center", gap: "10px", color: C.text, textDecoration: "none", fontSize: "0.87rem" }}>
                      <span style={{ width: "34px", height: "34px", background: C.tag, border: `1px solid ${C.border}`, borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{lnk.icon}</span>
                      {lnk.label}
                    </a>
                  );
                })}
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.15}>
            <div style={{ ...mkCard(), display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>Send a Message</div>
              <input value={form.name} onChange={function (e) { setForm(function (f) { return { ...f, name: e.target.value }; }); }} placeholder="Your Name" style={mkInp} />
              <input value={form.email} onChange={function (e) { setForm(function (f) { return { ...f, email: e.target.value }; }); }} placeholder="Your Email" type="email" style={mkInp} />
              <textarea value={form.message} onChange={function (e) { setForm(function (f) { return { ...f, message: e.target.value }; }); }} placeholder="Your message..." rows={4} style={{ ...mkInp, resize: "vertical" }} />
              <button onClick={submitForm} disabled={formStatus === "sending"} style={{ background: formStatus === "sent" ? "rgba(67,233,123,0.12)" : C.accent, border: formStatus === "sent" ? "1px solid rgba(67,233,123,0.4)" : "none", borderRadius: "10px", padding: "12px", cursor: "pointer", color: formStatus === "sent" ? GREEN : "#fff", fontWeight: 700, fontSize: "0.9rem", transition: "all 0.3s" }}>
                {formStatus === "sending" ? "Sending..." : formStatus === "sent" ? "✓ Message Sent!" : "Send Message →"}
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ textAlign: "center", padding: "1.8rem", color: C.muted, fontSize: "0.78rem", borderTop: `1px solid ${C.border}` }}>
        <p>
          Built with ❤️ — <span style={{ color: C.accent }}>Pranav Dutt Kaushik</span> · VIT '24 · Backend Engineer
          {visitors && <span style={{ marginLeft: "1rem", fontFamily: "monospace", opacity: 0.7 }}>👁 {visitors} visits</span>}
        </p>
      </footer>

      {/* BACK TO TOP */}
      {backTop && (
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} style={{ position: "fixed", bottom: "2rem", right: chatOpen ? "330px" : "2rem", width: "42px", height: "42px", background: C.accent, color: "#fff", border: "none", borderRadius: "12px", cursor: "pointer", fontSize: "1.1rem", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 18px rgba(108,99,255,0.45)", transition: "right 0.3s", zIndex: 99 }}>↑</button>
      )}

      {/* AI CHAT */}
      {chatOpen && (
        <div style={{ position: "fixed", bottom: "2rem", right: "2rem", width: "310px", background: C.card, border: `1px solid ${C.border}`, borderRadius: "18px", boxShadow: "0 24px 60px rgba(0,0,0,0.45)", zIndex: 200, display: "flex", flexDirection: "column", maxHeight: "500px", animation: "fadeUp 0.25s ease" }}>
          <div style={{ padding: "1rem 1.2rem", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(135deg,rgba(108,99,255,0.13),transparent)", borderRadius: "18px 18px 0 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "linear-gradient(135deg,#6c63ff,#a78bfa)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.9rem" }}>🤖</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.86rem" }}>Ask about Pranav</div>
                <div style={{ fontSize: "0.68rem", color: GREEN }}>● AI Online</div>
              </div>
            </div>
            <button onClick={() => setChatOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: C.muted, fontSize: "1.3rem", lineHeight: 1 }}>×</button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.65rem", minHeight: "0" }}>
            {msgs.map(function (m, i) {
              return (
                <div key={i} className={m.role === "user" ? "chat-u" : "chat-a"} style={m.role === "assistant" ? { background: theme === "dark" ? "#1a1a26" : "#f0f0fa", border: `1px solid ${C.border}`, color: C.text } : {}}>
                  {m.content}
                </div>
              );
            })}
            {chatLoading && <div className="chat-a" style={{ background: theme === "dark" ? "#1a1a26" : "#f0f0fa", border: `1px solid ${C.border}`, color: C.muted, opacity: 0.7 }}>Thinking...</div>}
            {msgs.length === 1 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", marginTop: "0.3rem" }}>
                {quickQs.map(function (q) {
                  return (
                    <button key={q} onClick={() => setInput(q)} style={{ background: C.tag, border: `1px solid ${C.border}`, borderRadius: "8px", padding: "6px 10px", cursor: "pointer", color: C.muted, fontSize: "0.73rem", textAlign: "left" }}>{q}</button>
                  );
                })}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          <div style={{ padding: "0.8rem", borderTop: `1px solid ${C.border}`, display: "flex", gap: "0.5rem" }}>
            <input value={input} onChange={function (e) { setInput(e.target.value); }} onKeyDown={function (e) { if (e.key === "Enter") sendChat(); }} placeholder="Ask anything..." style={{ ...mkInp, flex: 1, padding: "8px 12px", fontSize: "0.81rem" }} />
            <button onClick={sendChat} disabled={chatLoading} style={{ background: C.accent, border: "none", borderRadius: "8px", width: "36px", height: "36px", cursor: "pointer", color: "#fff", fontSize: "1rem", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>↑</button>
          </div>
        </div>
      )}
    </div>
  );
}
