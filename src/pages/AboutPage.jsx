
import React from 'react';
import { Link } from 'react-router-dom';
import {
  HandHeart,
  Users,
  Building2,
  HeartHandshake,
  Search,
  CalendarDays,
  ArrowRight
} from 'lucide-react';
import Container from '../components/Container.jsx';

const values=[
  {
    icon: HandHeart,
    title: 'Make a difference',
    text: 'Help volunteers discover meaningful opportunities and contribute to causes they care about.',
  },
  {
    icon: Building2,
    title: 'Support organizations',
    text: 'Give organizations a place to share their opportunities, organize shifts and connect with volunteers.',
  },
  {
    icon: Users,
    title: 'Build stronger communities',
    text: 'Bring people together through volunteering and encourage positive change in local communities.',
  },
];

const steps=[
  {
    icon: Search,
    title: 'Explore opportunities',
    text: 'Browse opportunities based on your interests, location and availability.',
  },
  {
    icon: CalendarDays,
    title: 'Get involved',
    text: 'Apply for opportunities or reserve a spot in an available shift.',
  },
  {
    icon: HeartHandshake,
    title: 'Make an impact',
    text: 'Contribute your time and skills to support your community.',
  },
];

export default function AboutPage() {
  return (
    <Container className="py-8 md:py-12">

      {/* About header */}
      <header className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-aid-footer to-aid-primary p-8 text-white shadow-md md:p-12">

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="absolute -right-20 -top-36 h-96 w-96 rounded-full border border-white/15" />
          <div className="absolute -right-10 -top-24 h-80 w-80 rounded-full border border-white/15" />
          <div className="absolute right-0 -top-12 h-64 w-64 rounded-full border border-white/15" />

          <HeartHandshake
            size={200}
            strokeWidth={0.8}
            className="absolute right-12 top-1/2 hidden -translate-y-1/2 text-white/10 md:block"
          />
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium">
          <HandHeart size={17} />
          About AidConnect
        </span>

        <h1 className="mb-4 mt-5 max-w-2xl font-display text-3xl font-bold text-white md:text-5xl">
          Connecting people.
          Strengthening communities.
        </h1>

        <p className="mb-0 max-w-2xl text-base leading-relaxed text-white/85 md:text-lg">
          AidConnect brings volunteers and organizations together,
          making it easier to discover opportunities, contribute
          to meaningful causes and make a positive difference.
        </p>
      </header>

      {/* Mission */}
      <section className="my-12 text-center">
        <p className="mb-2 text-sm font-bold uppercase tracking-widest text-(--primary)">
          Our mission
        </p>

        <h2 className="font-display text-3xl font-bold">
          Making volunteering more accessible
        </h2>

        <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-(--muted)">
          We believe that giving back should be simple.
          AidConnect helps volunteers find opportunities while
          supporting organizations in managing their activities
          and reaching people who want to help.
        </p>
      </section>

      {/* Our values */}
      <section className="grid gap-5 md:grid-cols-3">
        {values.map(({ icon: Icon, title, text }) => (
          <article
            key={title}
            className="rounded-2xl border border-(--line) border-t-4 border-t-aid-primary bg-(--panel) p-7 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
          >
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-aid-primary/10 text-(--primary)">
              <Icon size={28} />
            </div>

            <h3 className="font-display text-xl font-bold">
              {title}
            </h3>

            <p className="mb-0 leading-relaxed text-(--muted)">
              {text}
            </p>
          </article>
        ))}
      </section>

      {/* How it works */}
      <section className="my-12 rounded-3xl border border-(--line) bg-(--panel) p-7 md:p-10">
        <div className="mb-8 text-center">
          <h2 className="font-display text-3xl font-bold">
            How it works
          </h2>

          <p className="text-(--muted)">
            Getting involved is simple.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <div key={title} className="text-center">
              <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-aid-primary/10 text-(--primary)">
                <Icon size={28} />

                <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-aid-primary text-sm font-bold text-white">
                  {index + 1}
                </span>
              </div>

              <h3 className="text-lg font-bold">
                {title}
              </h3>

              <p className="mb-0 text-sm leading-relaxed text-(--muted)">
                {text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Explore opportunities */}
      <section className="rounded-3xl bg-aid-footer p-8 text-center text-white md:p-10">
        <h2 className="font-display text-3xl font-bold text-white">
          Your time can make a difference.
        </h2>

        <p className="mb-6 text-white/80">
          Find a cause you care about and start giving back.
        </p>

        <Link
          to="/opportunities"
          className="inline-flex items-center justify-center gap-3 rounded-xl bg-white px-6 py-3 font-semibold text-aid-footer no-underline transition-colors hover:bg-emerald-50"
        >
          Explore opportunities
          <ArrowRight size={19} />
        </Link>
      </section>

    </Container>
  );
}
