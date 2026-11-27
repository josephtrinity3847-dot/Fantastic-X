import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, ExternalLink, Headphones, Mail, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <SeoHead
        title="About FANTASTIC X"
        description="Learn about FANTASTIC X — a FiveM digital marketplace and engineering studio delivering vehicles, MLOs, scripts, and custom servers."
      />
      <section className="space-y-4">
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#A78BFA]">ABOUT THE STUDIO</div>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#F4F4F8]">
          POWER YOUR FIVE M EXPERIENCE.
        </h1>
        <p className="text-base text-[#A1A1AA] leading-relaxed max-w-3xl">
          FANTASTIC X is an engineering-led FiveM digital marketplace offering 230 structured digital assets and custom development packages across custom vehicles, MLO interiors, roleplay scripts, EUP uniforms, HUD systems, weapons audio, mapping, and turnkey server engineering.
        </p>
      </section>

      <div className="rounded-2xl overflow-hidden border border-white/[0.08] bg-[#12131B]">
        <img
          src="/src/assets/images/hero_fantasticx_studio_1795811489050.jpg"
          alt="FANTASTIC X engineering environment"
          className="w-full h-72 object-cover"
        />
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: 'Structured Performance',
            body: 'Every script and asset targets clean Cfx.re packaging, minimal client resmon impact, and explicit dependency documentation across QBCore, Qbox, ESX, and Standalone.',
          },
          {
            title: 'Transparent USD Pricing',
            body: 'Catalog assets follow straightforward USD pricing between $5 and $50 with verified Tebex webhook fulfillment and clear version tracking.',
          },
          {
            title: 'End-to-End Studio',
            body: 'Beyond off-the-shelf resources, our engineering division handles custom script development, database optimizations, MLO lighting reworks, and full roleplay launches.',
          },
        ].map((card) => (
          <div key={card.title} className="p-6 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-2.5">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">{card.title}</h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">{card.body}</p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-3">
        <Link to="/marketplace" className="px-5 py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg">
          Explore 230 Products
        </Link>
        <Link to="/services" className="px-5 py-2.5 text-sm font-medium text-[#E4E4EE] bg-[#14151E] border border-white/10 rounded-lg">
          Commission Custom Work
        </Link>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { notify } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        notify(data.error || 'Could not send inquiry.', 'error');
        return;
      }
      setSent(true);
      setSubject('');
      setMessage('');
      notify(data.message || 'Message received.', 'success');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <SeoHead title="Contact Us" description="Contact FANTASTIC X regarding FiveM products, enterprise licensing, or custom studio work." />

      <div className="lg:col-span-5 space-y-5">
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#A78BFA]">DIRECT INQUIRY</div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F4F8]">Contact FANTASTIC X</h1>
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Have pre-sales compatibility questions, bulk licensing requests, or partnership inquiries? Send a message directly to our studio desk.
        </p>
        <div className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3 text-sm">
          <div className="flex items-center gap-2.5 text-[#F4F4F8]">
            <Mail className="w-4 h-4 text-[#A78BFA]" />
            <span>support@fantasticx.dev</span>
          </div>
          <Link to="/discord" className="flex items-center gap-2 text-xs text-[#A78BFA] hover:text-white">
            <span>Prefer live ticket support? Visit Discord Support</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
        {sent ? (
          <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center gap-2.5 text-sm text-emerald-100">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Inquiry received. Our studio team will reply to your email.</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Name *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#D4D4DF]">Email *</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
            />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[#D4D4DF]">Subject *</span>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-[#D4D4DF]">Message *</span>
          <textarea
            required
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
          />
        </label>
        <button
          type="submit"
          disabled={sending}
          className="px-6 py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
        >
          {sending ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}

export function DiscordSupportPage() {
  const { settings } = useStore();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <SeoHead title="Discord Support" description="Join the FANTASTIC X Discord server for FiveM asset support, release announcements, and ticket assistance." />

      <div className="p-8 sm:p-10 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
        <div className="flex items-center gap-3">
          <Headphones className="w-6 h-6 text-[#A78BFA]" />
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#A78BFA]">COMMUNITY &amp; TICKET DESK</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F4F8]">FANTASTIC X Discord Support</h1>
        <p className="text-base text-[#A1A1AA] max-w-2xl leading-relaxed">
          Connect directly with our engineering support desk for resource installation guidance, Cfx.re Keymaster synchronization, update changelogs, and custom project check-ins.
        </p>

        <div className="flex flex-wrap gap-4 pt-2">
          <a
            href={settings.discordInviteUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg"
          >
            Join FANTASTIC X Discord
            <ExternalLink className="w-4 h-4" />
          </a>
          <a
            href={settings.discordSupportUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#E4E4EE] bg-[#161722] border border-white/10 rounded-lg hover:border-[#7C3AED]/60"
          >
            Open Support Channel
            <ExternalLink className="w-4 h-4" />
          </a>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#A1A1AA] hover:text-white"
          >
            Open Web Portal Ticket
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: '1. Keep Order Reference Ready',
            desc: 'Provide your FX- order number or Tebex transaction ID (tbx-...) for rapid verification.',
          },
          {
            title: '2. Share Console Logs',
            desc: 'Paste client/server F8 errors, framework version (QBCore/ESX/Qbox), and artifact build.',
          },
          {
            title: '3. Keymaster Verification',
            desc: 'Ensure you are signed into the exact Cfx.re account used during Tebex checkout.',
          },
        ].map((step) => (
          <div key={step.title} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-2">
            <h2 className="font-display text-base font-semibold text-[#F4F4F8]">{step.title}</h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">{step.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'How are FANTASTIC X scripts and assets delivered after checkout?',
    a: 'All verified digital purchases synchronize via Tebex webhook. Once payment is confirmed, your order unlocks inside your Customer Downloads library with license details and your Cfx.re Keymaster portal for escrowed assets.',
  },
  {
    q: 'Which FiveM frameworks are supported?',
    a: 'Each product page specifies exact compatibility across QBCore, Qbox, ESX Legacy, and Standalone. Dependencies such as ox_lib or oxmysql are listed explicitly under Technical Specifications.',
  },
  {
    q: 'Can I request modifications or custom development?',
    a: 'Yes. Visit the Custom Development Services page or order any Category I / Category J service package, and submit your framework and feature brief.',
  },
  {
    q: 'Are product prices fixed across all 230 resources?',
    a: 'Catalog assets are priced cleanly in USD from $5 to $50. Promotional bundles and storewide discount codes can be applied during checkout.',
  },
  {
    q: 'What if an asset does not appear in my Keymaster account?',
    a: 'Confirm you checked out with your active Cfx.re account, allow a few minutes for Tebex sync, then open a ticket in your Customer Dashboard or Discord Support with your FX- order number.',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <SeoHead title="Frequently Asked Questions" description="Answers regarding FiveM installations, Tebex fulfillment, escrow, and custom studio commissions." />
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#A78BFA]">KNOWLEDGE BASE</div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F4F8] mt-1">Frequently Asked Questions</h1>
      </div>

      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="rounded-xl bg-[#12131B] border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
              >
                <span className="font-display text-sm sm:text-base font-medium text-[#F4F4F8]">{item.q}</span>
                <ChevronDown className={`w-4 h-4 text-[#A1A1AA] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen ? (
                <div className="px-5 pb-4 text-sm text-[#A1A1AA] leading-relaxed border-t border-white/[0.05] pt-3">
                  {item.a}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PolicyShell({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <SeoHead title={title} description={`${title} governing digital FiveM purchases and custom services at FANTASTIC X.`} />
      <div className="border-b border-white/[0.08] pb-5 space-y-2">
        <div className="flex items-center gap-2 font-mono text-xs text-[#A78BFA]">
          <ShieldCheck className="w-4 h-4" />
          <span>UPDATED {updated}</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F4F8]">{title}</h1>
      </div>

      <div className="space-y-6">
        {sections.map((sec) => (
          <section key={sec.heading} className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">{sec.heading}</h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <PolicyShell
      title="Terms & Conditions"
      updated="2026"
      sections={[
        {
          heading: '1. Digital Asset Licensing',
          body: 'Each FANTASTIC X purchase grants a non-transferable license for deployment on your FiveM server(s) tied to your Cfx.re Keymaster or studio account. Reselling, leaking, decompiling escrowed files, or redistributing assets is strictly prohibited.',
        },
        {
          heading: '2. Server Compatibility & Dependencies',
          body: 'Customers are responsible for running supported FiveM server builds and stated framework dependencies (such as ox_lib, oxmysql, QBCore, Qbox, or ESX Legacy) prior to installation.',
        },
        {
          heading: '3. Platform Independence',
          body: 'FANTASTIC X is an independent FiveM asset studio and is not affiliated with Rockstar Games, Take-Two Interactive, or Cfx.re.',
        },
      ]}
    />
  );
}

export function PrivacyPage() {
  return (
    <PolicyShell
      title="Privacy Policy"
      updated="2026"
      sections={[
        {
          heading: '1. Data Collected',
          body: 'We store only the information required to operate customer accounts, order verification, license entitlements, support tickets, and custom project briefs: email address, display handle, optional Discord/Cfx.re handles, and order records.',
        },
        {
          heading: '2. Payment Processing',
          body: 'Card and payment credentials are processed externally through Tebex. FANTASTIC X never stores raw payment card numbers.',
        },
        {
          heading: '3. Session Security',
          body: 'Authentication sessions rely on signed HttpOnly cookies and salted scrypt password hashing. Account deletion or data export requests may be submitted via Contact Us.',
        },
      ]}
    />
  );
}

export function RefundPolicyPage() {
  return (
    <PolicyShell
      title="Refund Policy"
      updated="2026"
      sections={[
        {
          heading: '1. Digital Goods Policy',
          body: 'Because FiveM scripts, MLOs, vehicles, clothing packs, and HUD packages are irrevocable digital goods delivered electronically, all completed downloads and Keymaster transfers are generally final.',
        },
        {
          heading: '2. Defective Package Resolution',
          body: 'If a resource exhibits a reproducible technical defect under its documented framework and dependencies that our engineering team cannot resolve within a reasonable timeframe, a replacement credit or refund may be issued at studio discretion.',
        },
        {
          heading: '3. Custom Development Milestones',
          body: 'Custom engineering deposits cover allocated developer time. Unused future milestones may be cancelled prior to commencement.',
        },
      ]}
    />
  );
}
