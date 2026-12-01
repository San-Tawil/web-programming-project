import React, { useState } from 'react';
import { dashboardRequest } from '../api/dashboard.js';

const labelClasses = 'grid gap-[0.45rem] font-medium text-(--muted)';
const fieldClasses = 'w-full rounded-xl border border-(--line) bg-white/2 px-[0.9rem] py-[0.8rem] text-(--text) focus:outline-2 focus:outline-offset-2 focus:outline-(--primary)';

const ContactPage = () => {
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  async function submit(event) {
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
    <section className="pt-[4.5rem] pb-16">
      <div className="mx-auto w-[calc(100%-2rem)] grid max-w-[1120px] items-start gap-8 min-[761px]:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="mt-0 mb-3 text-[0.72rem] font-bold tracking-[0.12em] text-(--primary) uppercase">Contact us</p>
          <h1 id="contact-title">Let’s build something great together.</h1>
          <p className="max-w-[520px] text-[1.05rem] text-(--muted)">
            Send us a question or share how your organization would like to get involved.
          </p>
        </div>

        <form className="grid gap-4 rounded-[22px] border border-(--line) bg-(--panel) p-6" aria-labelledby="contact-title" onSubmit={submit} onChange={() => setNotice('')}>
          <label className={labelClasses}>
            Name
            <input className={fieldClasses} name="name" maxLength={120} type="text" autoComplete="name" required placeholder="Your name" />
          </label>

          <label className={labelClasses}>
            Email
            <input className={fieldClasses} name="email" maxLength={254} type="email" autoComplete="email" required placeholder="you@example.com" />
          </label>

          <label className={labelClasses}>
            Message
            <textarea className={fieldClasses} name="message" maxLength={5000} rows="5" required placeholder="Write your message here..." />
          </label>

          <button type="submit" disabled={sending} className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-aid-primary px-5 py-3 font-semibold text-white disabled:cursor-wait">
            {sending ? 'Sending…' : 'Send message'}
          </button>
          <p role="status" className="m-0 text-sm text-(--muted)">{notice}</p>
        </form>
      </div>
    </section>
  );
};

export default ContactPage;
