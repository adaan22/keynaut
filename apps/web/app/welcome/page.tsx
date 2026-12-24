import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Check, Plus, X } from "lucide-react";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Keynaut — Masked production data, approved access, audit PDF",
  description:
    "Keynaut masks a Postgres read replica by default, opens a column for at most 24 hours after a second person approves, and gives your auditor a PDF. $24,000 a year. Fourteen days or your money back.",
};

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
const CTA_HREF = CONTACT_EMAIL
  ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Keynaut install")}`
  : "#offer";

const NAV = [
  { label: "How it works", href: "#how" },
  { label: "Offer", href: "#offer" },
  { label: "Storage", href: "#storage" },
  { label: "FAQ", href: "#faq" },
];

const STEPS = [
  {
    title: "Point it at a replica",
    body: "Give Keynaut a read-only user on a Postgres read replica, never the primary. It only runs SELECT, with a row limit.",
  },
  {
    title: "Scan and mask",
    body: "Emails, names, phones, addresses, birth dates, account numbers and SINs are found and masked by default. You review what the scan flagged and what it missed.",
  },
  {
    title: "Approve, then it expires",
    body: "Someone asks for a column and gives a reason. An approver you name says yes. The grant lasts at most 24 hours, then revokes itself.",
  },
  {
    title: "Hand over the PDF",
    body: "One export with the data inventory, the access log and every approval, each tied to a named person. Also as CSV and JSON.",
  },
];

const INCLUDED = [
  "One Postgres read replica, masked by default",
  "A column opens for 24 hours at most, after a second person approves",
  "Evidence PDF: inventory, access log, approval history",
  "The founder on the install call until the first PDF exists",
  "The one-page storage note, before you sign",
];

const STORED = [
  "Which columns were classified as sensitive, and how",
  "Your replica connection, encrypted with AES-256-GCM",
  "Unmask requests, approvals and grants",
  "The audit log: who, what, when, and the reason given",
];

const NOT_STORED = [
  "Your rows. They are read on demand, not copied or kept.",
  "Anything from your primary database.",
  "Data sent to a third party. Keynaut runs on your infrastructure.",
];

const NOT_THIS = [
  "Postgres only. No MySQL, SQL Server, Snowflake or MongoDB.",
  "Self-hosted with Docker. There is no hosted version.",
  "No Jira or ServiceNow ticket integration.",
  "Approvals happen in the web app or CLI, not in Slack.",
];

const FAQ = [
  {
    q: "What does fourteen days mean?",
    a: "Fourteen days from the day we can reach your read replica. If the evidence PDF is not done by then, the contract ends and the amount you paid is returned.",
  },
  {
    q: "Why only five companies?",
    a: "One person sits every install. The offer closes after five companies, or 90 days after this price went up, whichever comes first.",
  },
  {
    q: "What if the scan misses a column?",
    a: "It can. You see every column with the classification the scan chose, and you can set the mask on any column by hand. During your install we write down what it missed.",
  },
  {
    q: "Is a 24-hour grant too long, or too short?",
    a: "24 hours is a ceiling, not a default. Requests are for as long as the work needs, down to a minute.",
  },
  {
    q: "Who can approve?",
    a: "Whoever you name, by email address or by email domain. The person who asks should not be the only one who can approve.",
  },
];

const SAMPLE_ROWS = [
  { id: "1042", email: "a.lovelace@example.com", name: "A*** L***", account: "****4821" },
  { id: "1043", email: "g.hopper@example.com", name: "G*** H***", account: "****0937" },
  { id: "1044", email: "k.johnson@example.com", name: "K*** J***", account: "****2260" },
  { id: "1045", email: "m.hamilton@example.com", name: "M*** H***", account: "****7714" },
];

function CtaLink({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <a
      href={CTA_HREF}
      className={[
        "inline-flex h-11 items-center justify-center bg-crimson px-6 text-sm font-semibold text-white transition-colors hover:bg-[#8a2630]",
        className,
      ].join(" ")}
    >
      {children}
    </a>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b-2 border-ink bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-[96rem] items-center justify-between gap-4 px-6 py-3 lg:px-12">
        <Link href="/welcome" className="flex items-center gap-2.5">
          <Image src="/keynaut-mark.png" alt="" width={36} height={36} priority className="h-9 w-9" />
          <span className="app-title text-2xl leading-none">Keynaut</span>
        </Link>
        <nav aria-label="Page" className="hidden items-center gap-7 text-sm md:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="text-body hover:text-ink hover:underline">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          <Link href="/login" className="hidden text-sm font-medium text-body hover:text-ink sm:inline">
            Sign in
          </Link>
          <CtaLink className="h-9 px-4">Book the install</CtaLink>
        </div>
      </div>
    </header>
  );
}

function SampleSheet() {
  return (
    <figure className="min-w-0">
      <div className="hl mb-2 block px-3 py-2 text-xs font-semibold">
        Grant active on email. Approved by a second person. Re-masks in 23:41.
      </div>
      <div className="overflow-x-auto border border-ink bg-white">
        <table className="w-full min-w-[30rem] border-collapse text-xs">
          <thead>
            <tr className="border-b-2 border-ink">
              {[
                ["id", "clear"],
                ["email", "open"],
                ["name", "name"],
                ["account", "last4"],
              ].map(([column, note]) => (
                <th key={column} scope="col" className="border-r border-rule px-2.5 py-2 text-left last:border-r-0">
                  <span className="app-mono block font-semibold text-ink">{column}</span>
                  <span className="block text-[10px] font-normal text-mute">{note}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SAMPLE_ROWS.map((row, index) => (
              <tr key={row.id} className="border-b border-rule last:border-b-0">
                <td className="app-mono border-r border-rule px-2.5 py-2 tabular-nums">{row.id}</td>
                <td className="border-r border-rule px-2.5 py-2">
                  <span
                    className="hl-sweep app-mono px-1"
                    style={{ animationDelay: `${0.6 + index * 0.18}s` }}
                  >
                    {row.email}
                  </span>
                </td>
                <td className="border-r border-rule px-2.5 py-2">
                  <span className="redact app-mono">{row.name}</span>
                </td>
                <td className="px-2.5 py-2">
                  <span className="redact app-mono">{row.account}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="app-mono mt-2 text-xs text-mute">public.customers · sample data</figcaption>
    </figure>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-[96rem] px-6 pb-20 pt-14 lg:px-12 lg:pb-28 lg:pt-20">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-16">
        <div>
          <h1 className="app-title max-w-3xl text-5xl leading-[0.98] md:text-7xl">
            Production data stays masked until someone approves it.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-body">
            Connect a Postgres read replica. Keynaut masks the sensitive columns, opens one for up to 24 hours
            after an approver signs off, and gives your auditor a PDF of who saw what.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <CtaLink>Book the install</CtaLink>
            <a href="#offer" className="text-sm font-semibold underline underline-offset-4 hover:text-brand-deep">
              See the price and terms
            </a>
          </div>
          <p className="mt-6 max-w-md text-sm text-mute">
            $24,000 a year for one replica. If the PDF is not done in 14 days, you get your money back.
          </p>
        </div>
        <SampleSheet />
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-[96rem] scroll-mt-20 px-6 py-16 lg:px-12 lg:py-24">
      <h2 className="app-title max-w-3xl text-4xl leading-[1.02] md:text-6xl">
        Four steps, one install day.
      </h2>
      <ol className="mt-12 border-t-2 border-ink">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="grid gap-x-8 gap-y-2 border-b border-rule py-7 md:grid-cols-[3rem_minmax(0,20rem)_minmax(0,1fr)]"
          >
            <span className="app-mono text-sm text-mute tabular-nums">{index + 1}</span>
            <h3 className="app-title text-2xl leading-tight">{step.title}</h3>
            <p className="max-w-xl text-body">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Offer() {
  return (
    <section id="offer" className="mx-auto max-w-[96rem] scroll-mt-20 px-6 py-16 lg:px-12 lg:py-24">
      <div className="grid gap-px bg-ink lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="bg-brand p-8 text-white sm:p-12">
          <h2 className="app-title text-3xl leading-tight sm:text-4xl">Fourteen-Day Replica</h2>
          <div className="mt-8 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="app-title text-6xl tabular-nums sm:text-8xl">$24,000</span>
            <span className="text-white/75">a year, for one replica</span>
          </div>
          <ul className="mt-9 space-y-3">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-white/90">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-white" strokeWidth={2.5} />
                {item}
              </li>
            ))}
          </ul>
          <CtaLink className="mt-10">Book the install</CtaLink>
        </div>
        <div className="flex flex-col gap-px bg-ink">
          <div className="flex-1 bg-white p-8 sm:p-10">
            <h3 className="app-title text-2xl">The guarantee</h3>
            <p className="mt-3 text-body">
              The clock starts the day we can reach your read replica. If the evidence PDF is not done within
              fourteen days, the contract ends and what you paid comes back.
            </p>
          </div>
          <div className="flex-1 bg-white p-8 sm:p-10">
            <h3 className="app-title text-2xl">Why five companies</h3>
            <p className="mt-3 text-body">
              One person sits every install. The offer closes after five companies, or 90 days after this price
              went up, whichever comes first.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function StorageColumn({ title, items, isNegative = false }: { title: string; items: string[]; isNegative?: boolean }) {
  return (
    <div className="border-t-2 border-ink pt-5">
      <h3 className="app-title text-2xl">{title}</h3>
      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-body">
            {isNegative ? (
              <X className="mt-0.5 h-4 w-4 shrink-0 text-crimson" strokeWidth={2.5} />
            ) : (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={2.5} />
            )}
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Storage() {
  return (
    <section id="storage" className="mx-auto max-w-[96rem] scroll-mt-20 px-6 py-16 lg:px-12 lg:py-24">
      <h2 className="app-title max-w-3xl text-4xl leading-[1.02] md:text-6xl">What it keeps, and what it does not.</h2>
      <p className="mt-6 max-w-2xl text-lg text-body">
        This is the page your security questionnaire asks for. Keynaut runs on your infrastructure, next to your
        replica.
      </p>
      <div className="mt-12 grid gap-10 lg:grid-cols-3">
        <StorageColumn title="It stores" items={STORED} />
        <StorageColumn title="It does not store" items={NOT_STORED} />
        <StorageColumn title="It is not" items={NOT_THIS} isNegative />
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-6 py-16 lg:py-24">
      <h2 className="app-title text-4xl leading-[1.02] md:text-5xl">Questions</h2>
      <div className="mt-10 border-t-2 border-ink">
        {FAQ.map((item) => (
          <details key={item.q} className="group border-b border-rule py-5">
            <summary className="app-title flex cursor-pointer list-none items-center justify-between gap-4 text-xl [&::-webkit-details-marker]:hidden">
              {item.q}
              <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" />
            </summary>
            <p className="mt-3 max-w-2xl pr-9 text-body">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-brand text-white">
      <div className="mx-auto flex max-w-[96rem] flex-col items-start gap-8 px-6 py-16 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-20">
        <div className="flex items-center gap-6">
          <Image src="/keynaut-mark-light.png" alt="" width={96} height={96} className="hidden h-24 w-24 sm:block" />
          <div>
            <h2 className="app-title max-w-xl text-4xl leading-[1.02] md:text-5xl">
              Show your auditor who saw what.
            </h2>
            <p className="mt-3 text-white/75">Five installs this quarter. $24,000, fourteen days, refund if we miss.</p>
          </div>
        </div>
        <CtaLink>Book the install</CtaLink>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="mx-auto flex max-w-[96rem] flex-col items-start justify-between gap-3 px-6 py-8 text-xs text-mute lg:flex-row lg:items-center lg:px-12">
      <span>© {new Date().getFullYear()} Keynaut</span>
      <span>Postgres only · self-hosted · five companies</span>
      <Link href="/login" className="hover:text-ink hover:underline">
        Sign in
      </Link>
    </footer>
  );
}

export default function WelcomePage() {
  return (
    <div className="app-theme min-h-screen overflow-x-clip">
      <Header />
      <main>
        <Hero />
        <HowItWorks />
        <Offer />
        <Storage />
        <Faq />
      </main>
      <FinalCta />
      <Footer />
    </div>
  );
}
