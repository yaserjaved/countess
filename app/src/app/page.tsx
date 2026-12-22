import { ArrowDown, ArrowUpRight, Camera, Lock, Smartphone, WifiOff } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { Fragment, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";
import { Aurora } from "@/components/landing/aurora";
import { BackBar } from "@/components/landing/back-bar/back-bar";
import { Cta } from "@/components/landing/cta";
import { Faq } from "@/components/landing/faq";
import { FeatureCards } from "@/components/landing/feature-cards";
import { InkResult } from "@/components/landing/ink-result";
import { LandingNav } from "@/components/landing/nav";
import { HowItWorks } from "@/components/landing/phone-demo";
import { Marquee, Reveal, RevealLines } from "@/components/landing/reveal";
import { TextRotate } from "@/components/landing/text-rotate";
import { Why } from "@/components/landing/why";

const SITE = "https://countess.vercel.app";

const pill =
  "inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-[14px] font-medium tracking-[0.02em] uppercase transition-transform active:scale-[0.97]";

const PROMISES = [
  [Camera, "No typing", "Photos and taps, nothing to fill in"],
  [WifiOff, "Works offline", "Count in the cellar, it sends later"],
  [Smartphone, "On any iPhone", "From Safari, no App Store"],
  [Lock, "Private", "Your counts are yours alone"],
] as const;

function SectionHead({ eyebrow, title, body }: { eyebrow: string; title: ReactNode; body?: string }) {
  return (
    <Reveal>
      <div className="label-mono text-muted-foreground">{eyebrow}</div>
      <h2 className="display mt-3 text-[40px] sm:text-[56px]">{title}</h2>
      {body && <p className="mt-3 max-w-xl text-[17px] leading-relaxed text-muted-foreground">{body}</p>}
    </Reveal>
  );
}

export default async function Landing() {
  // A QR code to open Countess on a phone, drawn on the server: no script for it on the page.
  const qr = await QRCode.toString(`${SITE}/login`, { type: "svg", margin: 0, color: { dark: "#141414", light: "#ffffff" } });

  return (
    <main className="relative min-h-dvh overflow-x-clip pb-safe">
      <LandingNav />

      {/* Hero: the promise, and a delivery on the back bar to play with. */}
      <section className="relative isolate overflow-hidden">
        <Aurora />
        <div className="px-screen mx-auto max-w-6xl pt-[calc(env(safe-area-inset-top)+124px)] text-center sm:pt-[calc(env(safe-area-inset-top)+128px)]">
          <Reveal>
            <div className="liquid label-mono mx-auto inline-flex h-10 items-center divide-x divide-border rounded-full text-[12px] text-muted-foreground">
              <span className="flex items-center gap-2 px-4">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60" />
                  <span className="relative size-2 rounded-full bg-ok" />
                </span>
                For hotels, bars &amp; kitchens
              </span>
              <span className="hidden px-4 sm:block">One photo per delivery</span>
              <span className="hidden px-4 md:block">Claim in one tap</span>
            </div>
          </Reveal>
          <h1 className="display mt-6 text-[clamp(46px,12.5vw,60px)] sm:text-[clamp(60px,6.4vw,92px)]">
            <RevealLines
              lines={[
                <Fragment key="counts">
                  Counts <em>everything.</em>
                </Fragment>,
                <Fragment key="misses">
                  Misses <em>nothing.</em>
                </Fragment>,
              ]}
            />
          </h1>
          <Reveal delay={0.35}>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-[1.65] text-muted-foreground sm:text-[19px]">
              Photograph the invoice and the delivery. Countess counts every{" "}
              <TextRotate words={["bottle", "crate", "case", "keg", "carton"]} />, finds what&apos;s missing and writes the claim, before the
              driver has left.
            </p>
          </Reveal>
          <Reveal delay={0.45}>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/login" className={`${pill} sheen w-full bg-primary text-primary-foreground sm:w-auto`}>
                Try the demo <ArrowUpRight className="size-[18px]" />
              </Link>
              <a href="#how" className={`${pill} liquid w-full sm:w-auto`}>
                See how it works <ArrowDown className="size-[18px]" />
              </a>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.3} className="px-screen mx-auto mt-8 max-w-6xl sm:mt-12">
          <BackBar />
        </Reveal>

        <Reveal className="px-screen mx-auto max-w-4xl pt-6 pb-16">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border pt-6 text-left sm:grid-cols-4">
            {PROMISES.map(([Icon, t, d]) => (
              <li key={t} className="flex gap-3">
                <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={1.6} />
                <div>
                  <div className="text-[15px] font-medium">{t}</div>
                  <div className="text-[13px] leading-snug text-muted-foreground">{d}</div>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <div className="mb-20">
        <Marquee items={["Beer", "Wine", "Spirits", "Soft drinks", "Water", "Dairy", "Produce", "Coffee", "Cleaning", "Dry goods"]} />
      </div>

      <section id="how" className="px-screen mx-auto max-w-6xl scroll-mt-28">
        <SectionHead eyebrow="How it works" title={<>Four steps at the <em>back door</em></>} body="From the van doors opening to the claim in the supplier's inbox. Tap a step to see it." />
        <div className="mt-10">
          <HowItWorks />
        </div>
      </section>

      <div className="mt-28">
        <InkResult />
      </div>

      <section id="features" className="px-screen relative isolate mx-auto max-w-6xl scroll-mt-28 pt-28">
        <Aurora className="top-24" />
        <SectionHead
          eyebrow="Features"
          title={<>Made for the <em>cellar</em></>}
          body="Counting is where it starts. Everything a delivery can get wrong, Countess catches, and turns into money back."
        />
        <div className="mt-10">
          <FeatureCards />
        </div>
      </section>

      <section id="why" className="px-screen mx-auto max-w-6xl scroll-mt-28 pt-28">
        <SectionHead eyebrow="Why Countess" title={<>Leave the <em>clipboard</em> behind</>} body="The same delivery, the same five moments. See what changes." />
        <div className="mt-10">
          <Why />
        </div>
      </section>

      <section id="faq" className="px-screen mx-auto grid max-w-6xl scroll-mt-28 gap-10 pt-28 lg:grid-cols-[1fr_1.6fr]">
        <SectionHead eyebrow="FAQ" title={<>Good <em>questions</em></>} body="The ones head chefs and bar managers ask first." />
        <Reveal>
          <Faq />
        </Reveal>
      </section>

      <Reveal className="mx-2 mt-28 max-w-6xl sm:mx-auto">
        <Cta qr={qr} url={SITE} />
      </Reveal>

      <footer className="px-screen mx-auto mt-16 max-w-6xl pb-12">
        <div className="grid gap-10 border-t border-border pt-10 sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <span className="flex items-center gap-2 text-[20px] font-medium tracking-[-0.02em]">
              <LogoMark className="size-6" /> Countess
            </span>
            <p className="display mt-3 text-[24px] text-muted-foreground">
              Counts <em>everything.</em> Misses <em>nothing.</em>
            </p>
          </div>
          <nav aria-label="Product" className="flex flex-col gap-1 text-[15px]">
            <span className="label-mono mb-1 text-muted-foreground">Product</span>
            {(
              [
                ["#how", "How it works"],
                ["#features", "Features"],
                ["#why", "Why Countess"],
                ["#faq", "FAQ"],
              ] as const
            ).map(([href, label]) => (
              <a key={href} href={href} className="flex h-9 w-fit items-center hover:underline">
                {label}
              </a>
            ))}
          </nav>
          <nav aria-label="Get started" className="flex flex-col gap-1 text-[15px]">
            <span className="label-mono mb-1 text-muted-foreground">Get started</span>
            <Link href="/login" className="flex h-9 w-fit items-center hover:underline">
              Try the demo
            </Link>
            <Link href="/login" className="flex h-9 w-fit items-center hover:underline">
              Sign in
            </Link>
          </nav>
        </div>
        <div className="label-mono mt-10 flex flex-wrap items-center justify-between gap-3 text-muted-foreground">
          <span>Checked by Countess</span>
          <span>Photos and counts stay private to your account</span>
        </div>
      </footer>
    </main>
  );
}
