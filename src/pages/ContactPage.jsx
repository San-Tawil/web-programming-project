
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageCircle,
  Mail,
  HandHeart,
  Building2,
  Send,
  Info,
  ArrowRight
} from 'lucide-react';
import Container from '../components/Container.jsx';
import { dashboardRequest } from '../api/dashboard.js';

const labelClasses='grid gap-2 text-sm font-semibold text-(--text)';

const fieldClasses='w-full rounded-xl border border-(--line) bg-(--panel) px-4 py-3 text-(--text) focus:outline-2 focus:outline-offset-2 focus:outline-(--primary)';

export default function ContactPage() {
  const [notice, setNotice]=useState('');

  const [sending, setSending] = useState(false);
  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setSending(true);
    setNotice('');
    try {
      const result = await dashboardRequest('contact', { method: 'POST', body });
      setNotice(result.message);
      form.reset();
    } catch (error) { setNotice(error.message); }
    finally { setSending(false); }
  }

  return (
    <Container className="py-8 md:py-12">

      {/* Contact header */}
      <header className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-aid-footer to-aid-primary p-8 text-white shadow-md md:p-12">

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="absolute -right-20 -top-36 h-96 w-96 rounded-full border border-white/15" />
          <div className="absolute -right-10 -top-24 h-80 w-80 rounded-full border border-white/15" />
          <div className="absolute right-0 -top-12 h-64 w-64 rounded-full border border-white/15" />

          <MessageCircle
            size={170}
            strokeWidth={0.8}
            className="absolute right-12 top-1/2 hidden -translate-y-1/2 text-white/10 md:block"
          />
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium">
          <Mail size={17} />
          Contact us
        </span>

        <h1 className="mb-3 mt-5 font-display text-3xl font-bold text-white md:text-5xl">
          Let's get in touch.
        </h1>

        <p className="mb-0 max-w-xl leading-relaxed text-white/85">
          Have a question about AidConnect, volunteering
          or managing opportunities? We're here to help.
        </p>
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">

        {/* Helpful information */}
        <section>
          <h2 className="mb-2 font-display text-2xl font-bold">
            How can we help?
          </h2>

          <p className="mb-6 leading-relaxed text-(--muted)">
            Whether you're looking to volunteer or represent
            an organization, explore what AidConnect has to offer.
          </p>

          <div className="grid gap-4">

            <article className="flex items-start gap-4 rounded-2xl border border-(--line) bg-(--panel) p-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
                <HandHeart size={25} />
              </div>

              <div>
                <h3 className="mb-2 text-lg font-bold">
                  For volunteers
                </h3>

                <p className="mb-3 text-sm leading-relaxed text-(--muted)">
                  Discover opportunities and shifts that match
                  your interests and availability.
                </p>

                <Link
                  to="/opportunities"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-(--primary) no-underline hover:underline"
                >
                  Browse opportunities
                  <ArrowRight size={16} />
                </Link>
              </div>
            </article>

            <article className="flex items-start gap-4 rounded-2xl border border-(--line) bg-(--panel) p-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
                <Building2 size={25} />
              </div>

              <div>
                <h3 className="mb-2 text-lg font-bold">
                  For organizations
                </h3>

                <p className="mb-0 text-sm leading-relaxed text-(--muted)">
                  Share volunteering opportunities, organize
                  shifts and connect with volunteers through
                  AidConnect.
                </p>
              </div>
            </article>

          </div>
        </section>

        {/* Contact form */}
        <form
          className="grid gap-5 rounded-3xl border border-(--line) bg-(--panel) p-6 shadow-sm md:p-8"
          aria-labelledby="contact-title"
          onSubmit={handleSubmit}
          onChange={() => setNotice('')}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-aid-primary/10 text-(--primary)">
              <Mail size={24} />
            </div>

            <h2
              id="contact-title"
              className="m-0 font-display text-2xl font-bold"
            >
              Send us a message
            </h2>
          </div>

          <label className={labelClasses}>
            Full name

            <input
              className={fieldClasses}
              type="text"
              name="name" maxLength={120}
              autoComplete="name"
              required
              placeholder="Your name"
            />
          </label>

          <label className={labelClasses}>
            Email address

            <input
              className={fieldClasses}
              type="email"
              name="email" maxLength={254}
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>

          <label className={labelClasses}>
            Message

            <textarea
              className={fieldClasses + ' resize-y'}
              name="message" maxLength={5000}
              rows={5}
              required
              placeholder="How can we help you?"
            />
          </label>

          <div className="flex items-start gap-3 rounded-xl border border-(--line) bg-aid-primary/5 p-4 text-sm text-(--muted)">
            <Info
              size={19}
              className="mt-0.5 shrink-0 text-(--primary)"
            />

            <span>
              Your message is saved securely for the AidConnect team.
            </span>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border-0 bg-aid-primary px-6 py-3 font-semibold text-white transition-colors hover:bg-aid-footer"
          >
            <Send size={18} />
            {sending ? 'Sending…' : 'Send message'}
          </button>

          {notice && (
            <p
              role="status"
              className="m-0 text-sm text-(--muted)"
            >
              {notice}
            </p>
          )}
        </form>

      </div>
    </Container>
  );
}
